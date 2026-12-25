import { EntityHolder, MutationHolder } from "@shared/lib/holders";
import { type ApiResponse, CanceledError, toApiError } from "@shared/lib/http";
import { injectable } from "inversify";
import { computed, makeAutoObservable } from "mobx";

import {
  type AccessScope,
  canAccess,
  computeEffectivePermissions,
  isAdminRole,
  type Permission,
  resolveScope,
} from "../lib/permissions";
import {
  type IAccount,
  IAccountApi,
  type IPrivacySettings,
  type IProfile,
  type KnownRole,
  type ProfilePatch,
} from "./account";
import { ProfileModel } from "./profile-model";
import { IUserStore } from "./types";
import { UserModel } from "./user-model";

@injectable()
class UserStore implements IUserStore {
  /** Растёт при `reset`: ответ команды прежнего пользователя не применяется. */
  private _generation = 0;
  /** Общий холдер команд: `reset` отменяет все идущие. */
  private _commands = new MutationHolder<void, void>();

  private _holder = new EntityHolder<IAccount>({
    queryFn: (_, { signal }) => this._api.getMyUser({ signal }),
  });

  public privacyHolder = new EntityHolder<IPrivacySettings>({
    queryFn: (_, { signal }) => this._api.getPrivacySettings({ signal }),
  });

  constructor(@IAccountApi() private _api: IAccountApi) {
    // Списки прав сравниваются по содержимому: перечитанный пользователь с
    // теми же правами не перерисовывает экраны, которые их проверяют.
    makeAutoObservable(
      this,
      {
        roles: computed.struct,
        directPermissions: computed.struct,
        permissions: computed.struct,
      },
      { autoBind: true },
    );
  }

  get user() {
    return this._holder.data;
  }

  get model() {
    return this.user ? new UserModel(this.user) : null;
  }

  get profile() {
    return this.user?.profile
      ? new ProfileModel({ user: this.user, ...this.user.profile })
      : null;
  }

  get roles(): KnownRole[] {
    return this.user?.roles.map(r => r.name as KnownRole) ?? [];
  }

  get directPermissions(): Permission[] {
    return this.user?.directPermissions.map(p => p.name) ?? [];
  }

  get permissions(): Permission[] {
    const rolePerms =
      this.user?.roles.flatMap(r => r.permissions.map(p => p.name)) ?? [];

    return computeEffectivePermissions(rolePerms, this.directPermissions);
  }

  get isAdmin(): boolean {
    return isAdminRole(this.roles);
  }

  get privacy() {
    return this.privacyHolder.data;
  }

  get hasLoadedPrivacy() {
    return !this.privacyHolder.isIdle;
  }

  get privacyError() {
    return this.privacyHolder.error;
  }

  get error() {
    return this._holder.error?.message;
  }

  get isLoading() {
    return this._holder.isLoading;
  }

  get isReady() {
    return this._holder.isReady;
  }

  can(permission: Permission): boolean {
    return canAccess(this.roles, this.permissions, permission);
  }

  scope(permission: Permission): AccessScope | null {
    return resolveScope(this.roles, this.permissions, permission);
  }

  canOn(
    permission: Permission,
    owners: ReadonlyArray<string | null | undefined>,
  ): boolean {
    const scope = this.scope(permission);
    const userId = this.user?.id;

    return (
      scope === "all" ||
      (scope === "own" && !!userId && owners.includes(userId))
    );
  }

  hasRole(role: KnownRole): boolean {
    return this.roles.includes(role);
  }

  seed(user: IAccount) {
    this._writeUser(user);
  }

  /** Точечно обновить поля текущего пользователя (например, из socket-события). */
  patchUser(patch: Partial<IAccount>) {
    const user = this._holder.data;

    if (!user) return;

    this._writeUser({ ...user, ...patch });
  }

  /** Точечно обновить профиль текущего пользователя. */
  patchProfile(patch: Partial<IProfile>) {
    const user = this._holder.data;

    if (!user?.profile) return;

    this._writeUser({ ...user, profile: { ...user.profile, ...patch } });
  }

  /** Точечно обновить privacy-настройки (например, из socket-события). */
  patchPrivacy(settings: IPrivacySettings) {
    this._writePrivacy(settings);
  }

  load() {
    // Уже есть данные — обновляем «тихо», иначе полная загрузка со спиннером.
    return this._holder.isFilled ? this._holder.refresh() : this._holder.load();
  }

  refresh() {
    return this._holder.refresh();
  }

  async updateProfile(data: ProfilePatch) {
    const res = await this._command(signal =>
      this._api.updateMyProfile(data, { signal }),
    );
    const user = this._holder.data;

    if (res.data && user) this._writeUser({ ...user, profile: res.data });

    return res;
  }

  async loadPrivacy() {
    await this.privacyHolder.load();
  }

  async updatePrivacy(data: Partial<IPrivacySettings>) {
    const res = await this._command(signal =>
      this._api.updatePrivacySettings(data, { signal }),
    );

    if (res.data) this._writePrivacy(res.data);

    return res;
  }

  async setUsername(username: string) {
    const res = await this._command(signal =>
      this._api.setUsername({ username }, { signal }),
    );

    if (res.data) {
      this.patchUser({ username });
    }

    return res;
  }

  async changePassword(currentPassword: string, newPassword: string) {
    return this._command(signal =>
      this._api.changePassword({ currentPassword, newPassword }, { signal }),
    );
  }

  async requestEmailChange(email: string) {
    return this._command(signal =>
      this._api.updateMyUser({ email }, { signal }),
    );
  }

  async confirmEmailChange(code: string) {
    const res = await this._command(signal =>
      this._api.confirmEmailChange({ code }, { signal }),
    );

    if (res.data) this._writeUser(res.data);

    return res;
  }

  async requestVerifyEmail() {
    return this._command(signal => this._api.requestVerifyEmail({ signal }));
  }

  async verifyEmail(code: string) {
    const res = await this._command(signal =>
      this._api.verifyEmail({ code }, { signal }),
    );

    if (!res.error) {
      this.patchUser({ emailVerified: true });
    }

    return res;
  }

  async deleteMyAccount(password: string) {
    const res = await this._command(signal =>
      this._api.deleteMyUser({ password }, { signal }),
    );

    if (!res.error) {
      this.reset();
    }

    return res;
  }

  reset() {
    this._generation++;
    this._commands.reset();
    this._holder.reset();
    this.privacyHolder.reset();
  }

  /** Команда текущего пользователя; после `reset` её итог — отмена. */
  private async _command<T>(
    send: (signal: AbortSignal) => Promise<ApiResponse<T>>,
  ): Promise<ApiResponse<T>> {
    const generation = this._generation;
    // Ответ API — данные холдера как есть: ошибка доходит до вызывающего без обёртки.
    const result = await this._commands.run<ApiResponse<T>>(
      async ({ signal }) => ({ data: await send(signal), error: null }),
    );

    if (result.isCanceled || generation !== this._generation)
      return { error: new CanceledError() };

    return result.data ?? { error: toApiError(result.error) };
  }

  /** Внешняя запись свежее идущего чтения: оно отменяется, чтобы не затереть её. */
  private _writeUser(user: IAccount) {
    this._holder.cancel();
    this._holder.setData(user);
  }

  private _writePrivacy(settings: IPrivacySettings) {
    this.privacyHolder.cancel();
    this.privacyHolder.setData(settings);
  }
}

export { UserStore };
