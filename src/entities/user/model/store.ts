import { IMainApi } from "@shared/api";
import {
  IProfileUpdateRequestDto,
  KnownRole,
  PrivacySettingsDto,
  ProfileDto,
  UpdatePrivacySettingsBody,
  UserDto,
} from "@shared/api/gen/main/model";
import { EntityHolder } from "@shared/lib/holders";
import { injectable } from "inversify";
import { makeAutoObservable } from "mobx";

import {
  type AccessScope,
  canAccess,
  computeEffectivePermissions,
  isAdminRole,
  type Permission,
  resolveScope,
} from "../lib/permissions";
import { ProfileModel } from "./profile-model";
import { IUserStore } from "./types";
import { UserModel } from "./user-model";

@injectable()
class UserStore implements IUserStore {
  private _holder = new EntityHolder<UserDto>({
    queryFn: (_, { signal }) => this._api.getMyUser({ signal }),
  });

  public privacyHolder = new EntityHolder<PrivacySettingsDto>({
    queryFn: (_, { signal }) => this._api.getPrivacySettings({ signal }),
  });

  constructor(@IMainApi() private _api: IMainApi) {
    makeAutoObservable(this, {}, { autoBind: true });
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

  seed(user: UserDto) {
    this._holder.setData(user);
  }

  /** Точечно обновить поля текущего пользователя (например, из socket-события). */
  patchUser(patch: Partial<UserDto>) {
    const user = this._holder.data;

    if (!user) return;

    this._holder.setData({ ...user, ...patch });
  }

  /** Точечно обновить профиль текущего пользователя. */
  patchProfile(patch: Partial<ProfileDto>) {
    const user = this._holder.data;

    if (!user?.profile) return;

    this._holder.setData({
      ...user,
      profile: { ...user.profile, ...patch },
    });
  }

  /** Точечно обновить privacy-настройки (например, из socket-события). */
  patchPrivacy(settings: PrivacySettingsDto) {
    this.privacyHolder.setData(settings);
  }

  load() {
    // Уже есть данные — обновляем «тихо», иначе полная загрузка со спиннером.
    return this._holder.isFilled ? this._holder.refresh() : this._holder.load();
  }

  refresh() {
    return this._holder.refresh();
  }

  async updateProfile(data: IProfileUpdateRequestDto) {
    const res = await this._api.updateMyProfile(data);
    const user = this._holder.data;

    if (res.data && user) {
      this._holder.setData({ ...user, profile: res.data });
    }

    return res;
  }

  async loadPrivacy() {
    await this.privacyHolder.load();
  }

  async updatePrivacy(data: UpdatePrivacySettingsBody) {
    const res = await this._api.updatePrivacySettings(data);

    if (res.data) {
      this.privacyHolder.setData(res.data);
    }

    return res;
  }

  async setUsername(username: string) {
    const res = await this._api.setUsername({ username });

    if (res.data) {
      this.patchUser({ username });
    }

    return res;
  }

  async changePassword(currentPassword: string, newPassword: string) {
    return this._api.changePassword({ currentPassword, newPassword });
  }

  async requestEmailChange(email: string) {
    return this._api.updateMyUser({ email });
  }

  async confirmEmailChange(code: string) {
    const res = await this._api.confirmEmailChange({ code });

    if (res.data) {
      this._holder.setData(res.data);
    }

    return res;
  }

  async requestVerifyEmail() {
    return this._api.requestVerifyEmail();
  }

  async verifyEmail(code: string) {
    const res = await this._api.verifyEmail({ code });

    if (!res.error) {
      this.patchUser({ emailVerified: true });
    }

    return res;
  }

  async deleteMyAccount(password: string) {
    const res = await this._api.deleteMyUser({ password });

    if (!res.error) {
      this.reset();
    }

    return res;
  }

  reset() {
    this._holder.reset();
    this.privacyHolder.reset();
  }
}

export { UserStore };
