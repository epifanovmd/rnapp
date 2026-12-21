import { createInjectDecorator, SupportInitialize } from "@shared/lib/di";
import type { IHolderError, IHolderResult } from "@shared/lib/holders";
import { ApiError, ApiResponse } from "@shared/lib/http";

import type { AccessScope, Permission } from "../lib/permissions";
import type {
  IAccount,
  IPrivacySettings,
  IProfile,
  KnownRole,
  ProfilePatch,
} from "./account";
import { ProfileModel } from "./profile-model";
import { UserModel } from "./user-model";

export const IUserStore = createInjectDecorator<IUserStore>("IUserStore");

/**
 * Доменный стор **текущего пользователя**: профиль, роли и эффективные
 * permissions. Отвечает только за данные авторизованного юзера — поток
 * аутентификации (вход/2FA/сессия) живёт в `IAuthStore`.
 */
export interface IUserStore {
  readonly user: IAccount | null;
  /** User-центричная view-модель (имя, инициалы, даты, permissions). */
  readonly model: UserModel | null;
  readonly profile: ProfileModel | null;
  readonly roles: KnownRole[];
  /** Объединение permissions из всех ролей и прямых permissions пользователя. */
  readonly permissions: Permission[];
  readonly directPermissions: Permission[];
  /** superadmin bypass (роль KnownRole.admin) */
  readonly isAdmin: boolean;
  /** Настройки приватности уже запрашивались: их стоит перечитать после разрыва. */
  readonly hasLoadedPrivacy: boolean;
  readonly privacy: IPrivacySettings | null;
  /** Ошибка последней загрузки настроек приватности. */
  readonly privacyError: IHolderError | null;
  readonly error: string | undefined;
  readonly isLoading: boolean;
  readonly isReady: boolean;

  /** Есть ли у пользователя указанный permission (через роль, напрямую, или wildcard-иерархия). */
  can(permission: Permission): boolean;
  /**
   * Область права на действие: `all` — над всеми сущностями, `own` — только
   * над своими (`<право>:own`), `null` — права нет.
   */
  scope(permission: Permission): AccessScope | null;
  /**
   * Можно ли действие над сущностью: право на все или право на свои, если
   * пользователь среди `owners` (владелец, создатель).
   */
  canOn(
    permission: Permission,
    owners: ReadonlyArray<string | null | undefined>,
  ): boolean;
  /** Есть ли у пользователя указанная роль. */
  hasRole(role: KnownRole): boolean;

  /** Мгновенно положить пользователя без запроса (например, из ответа login). */
  seed(user: IAccount): void;
  /** Точечно обновить поля текущего пользователя (например, из socket-события). */
  patchUser(patch: Partial<IAccount>): void;
  /** Точечно обновить профиль текущего пользователя. */
  patchProfile(patch: Partial<IProfile>): void;
  /** Точечно обновить privacy-настройки (например, из socket-события). */
  patchPrivacy(settings: IPrivacySettings): void;

  /**
   * Загрузить текущего пользователя с сервера. Если данные уже есть —
   * обновляет их «тихо» (не сбрасывая видимое состояние).
   */
  load(): Promise<IHolderResult<IAccount>>;
  /** Принудительное фоновое обновление. */
  refresh(): Promise<IHolderResult<IAccount>>;
  updateProfile(data: ProfilePatch): Promise<ApiResponse<IProfile, ApiError>>;

  loadPrivacy(): Promise<void>;
  /** Сохранить настройки приватности; ошибку показывает потребитель (`notifyApiError`). */
  updatePrivacy(
    data: Partial<IPrivacySettings>,
  ): Promise<ApiResponse<IPrivacySettings, ApiError>>;
  setUsername(username: string): Promise<ApiResponse<IAccount, ApiError>>;
  /** Смена пароля; остальные сессии сервер завершает. */
  changePassword(
    currentPassword: string,
    newPassword: string,
  ): Promise<ApiResponse<void, ApiError>>;
  /** Запросить смену email: код уходит на новый адрес. */
  requestEmailChange(email: string): Promise<ApiResponse<IAccount, ApiError>>;
  /** Подтвердить смену email кодом из письма на новый адрес. */
  confirmEmailChange(code: string): Promise<ApiResponse<IAccount, ApiError>>;
  /** Код подтверждения текущего email уходит на этот email. */
  requestVerifyEmail(): Promise<ApiResponse<void, ApiError>>;
  verifyEmail(code: string): Promise<ApiResponse<void, ApiError>>;

  reset(): void;

  /** Удалить свой аккаунт; нужен текущий пароль. */
  deleteMyAccount(password: string): Promise<ApiResponse<void, ApiError>>;
}

export const IUserRealtime =
  createInjectDecorator<IUserRealtime>("IUserRealtime");

/**
 * Realtime-мост: подписывается на socket-события текущего пользователя и
 * синхронизирует `IUserStore`/`ISessionStore` без поллинга. Запускается на
 * время авторизованной сессии (см. `AppDataStore.initialize`), `initialize()`
 * возвращает отписку.
 */
export type IUserRealtime = SupportInitialize;
