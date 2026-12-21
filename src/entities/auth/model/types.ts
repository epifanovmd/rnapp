import { createInjectDecorator } from "@shared/lib/di";
import type { ApiError, ApiResponse } from "@shared/lib/http";
import type { ITokenSession, TokenGrant } from "@shared/lib/session";

export interface ISignIn {
  login: string;
  password: string;
}

/** Регистрация: нужен хотя бы один из логинов — телефон или email. */
export type SignUp = (
  { phone: string; email?: string } | { email: string; phone?: string }
) & { password: string; firstName?: string; lastName?: string };

/** Итог входа: токены либо запрос второго фактора. */
export type AuthResult =
  | { tokens: TokenGrant }
  | { require2FA: true; twoFactorToken: string; twoFactorHint?: string };

/** Пароли для включения и отключения второго фактора. */
export interface ITwoFactorPasswords {
  /** Текущий пароль аккаунта. */
  currentPassword: string;
  /** Пароль второго фактора. */
  password: string;
}

/** Auth-эндпоинты бэкенда, которые нужны стору; ответы входа уже проверены адаптером. */
export interface IAuthApi {
  signIn(input: ISignIn, signal: AbortSignal): Promise<ApiResponse<AuthResult>>;
  signUp(input: SignUp, signal: AbortSignal): Promise<ApiResponse<AuthResult>>;
  verify2FA(
    input: { password: string; twoFactorToken: string },
    signal: AbortSignal,
  ): Promise<ApiResponse<AuthResult>>;
  /** Серверный выход с явно переданным access-токеном уходящей сессии. */
  signOut(token: string): Promise<ApiResponse<void>>;
  signOutAll(): Promise<ApiResponse<void>>;
  enable2FA(
    input: ITwoFactorPasswords & { hint?: string },
  ): Promise<ApiResponse<unknown>>;
  disable2FA(input: ITwoFactorPasswords): Promise<ApiResponse<unknown>>;
}
export const IAuthApi = createInjectDecorator<IAuthApi>("IAuthApi");

/** Сессия токенов, с которой работает стор. */
export const IAuthSession =
  createInjectDecorator<ITokenSession>("IAuthSession");

export enum AuthStatus {
  Idle = "idle",
  Loading = "loading",
  Authenticated = "authenticated",
  Unauthenticated = "unauthenticated",
}

export const IAuthStore = createInjectDecorator<IAuthStore>("IAuthStore");

/**
 * Стор аутентификации и сессии. Доменные данные пользователя (профиль, роли,
 * permissions) живут в `IUserStore`.
 */
export interface IAuthStore {
  readonly status: AuthStatus;
  readonly isIdle: boolean;
  readonly isAuthenticated: boolean;
  readonly isLoading: boolean;
  readonly isReady: boolean;
  readonly twoFactorToken: string | null;
  readonly twoFactorHint?: string;
  readonly isTwoFactorRequired: boolean;
  /** Идёт восстановление сессии из хранилища. */
  readonly isRestoring: boolean;
  /** Поколение сессии: меняется при входе, выходе и смене аккаунта. */
  readonly generation: number;

  /** Вход; ошибка сервера — для тоста, `null` — вошли или нужен второй пароль. */
  signIn(params: ISignIn): Promise<ApiError | null>;
  verify2FA(password: string): Promise<ApiError | null>;
  /** Регистрация; ошибка сервера — для показа на экране, `null` — успех. */
  signUp(params: SignUp): Promise<ApiError | null>;
  /** Восстановить сессию; одновременные вызовы делят одно восстановление. */
  restore(): Promise<void>;
  /**
   * Начать вход вне форм стора (биометрия); возвращённая функция принимает
   * токены, пока попытка актуальна.
   */
  beginExternalSignIn(): (grant: TokenGrant) => boolean;
  /** Отменить незавершённую попытку входа (ушли с экрана). */
  cancelAttempt(): void;
  /** Выход: локальная сессия закрывается сразу, серверный выход — вдогонку. */
  logout(): Promise<void>;
  /** Локальный выход без запроса к серверу. */
  signOut(): void;
  /** Завершить все сессии на сервере, включая текущую, и выйти. */
  signOutAll(): Promise<ApiResponse<void, ApiError>>;
  /** Включить 2FA: второй пароль (и подсказка к нему) поверх текущего пароля. */
  enable2FA(
    data: ITwoFactorPasswords & { hint?: string },
  ): Promise<ApiResponse<unknown, ApiError>>;
  disable2FA(
    data: ITwoFactorPasswords,
  ): Promise<ApiResponse<unknown, ApiError>>;
}
