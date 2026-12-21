import {
  type ApiError,
  type ApiResponse,
  UnknownApiError,
} from "@shared/lib/http";
import { createEnumModelBase } from "@shared/lib/models";
import type { ITokenSession, TokenGrant } from "@shared/lib/session";
import { injectable } from "inversify";
import { makeAutoObservable } from "mobx";

import {
  type AuthResult,
  AuthStatus,
  IAuthApi,
  IAuthSession,
  IAuthStore,
  type ISignIn,
  type ITwoFactorPasswords,
  type SignUp,
} from "./types";

const AuthStatusModel = createEnumModelBase<typeof AuthStatus>(AuthStatus);

/** Стор аутентификации и сессии: состояние, переходы и вызовы auth-эндпоинтов API. */
@injectable()
class AuthStore implements IAuthStore {
  public status = AuthStatus.Idle;
  public twoFactorToken: string | null = null;
  public twoFactorHint?: string;
  public generation: number;

  private statusModel = new AuthStatusModel(() => this.status);
  /** Номер текущей попытки входа или восстановления: ответ прежней не применяется. */
  private _attempt = 0;
  private _controller = new AbortController();
  private _restoring?: Promise<void>;
  /** Токены кладёт сам стор: `onTokenChange` от этой записи пропускается. */
  private _accepting = false;

  constructor(
    @IAuthApi() private _api: IAuthApi,
    @IAuthSession() private _session: ITokenSession,
  ) {
    this.generation = _session.generation;
    makeAutoObservable(this, {}, { autoBind: true });

    this._session.onSessionExpired(this._reset);
    this._session.onTokenChange(this._onTokenChange);
  }

  get isTwoFactorRequired() {
    return this.twoFactorToken !== null;
  }

  get isIdle() {
    return this.statusModel.isIdle;
  }

  get isAuthenticated() {
    return this.statusModel.isAuthenticated;
  }

  get isLoading() {
    return this.statusModel.isLoading;
  }

  get isReady() {
    return !this.isIdle && !this.isLoading;
  }

  get isRestoring() {
    return !!this._restoring;
  }

  signIn(params: ISignIn) {
    this._reset();

    return this._authenticate(signal => this._api.signIn(params, signal));
  }

  signUp(params: SignUp) {
    this._reset();

    return this._authenticate(signal => this._api.signUp(params, signal));
  }

  verify2FA(password: string) {
    const twoFactorToken = this.twoFactorToken;

    if (!twoFactorToken) return Promise.resolve(null);

    this._nextAttempt();

    return this._authenticate(signal =>
      this._api.verify2FA({ twoFactorToken, password }, signal),
    );
  }

  beginExternalSignIn() {
    this._reset();
    const attempt = this._attempt;

    return (grant: TokenGrant) => this._accept(grant, attempt);
  }

  cancelAttempt() {
    if (!this.isAuthenticated && !this._restoring) this._reset();
  }

  restore() {
    if (this._restoring) return this._restoring;

    const attempt = this._nextAttempt();

    this.status = AuthStatus.Loading;
    this._restoring = this._session.restoreSession().then(
      ok => this._restored(attempt, ok),
      () => this._restored(attempt, false),
    );

    return this._restoring;
  }

  async logout() {
    // Реквизиты уходящей сессии фиксируются до очистки: обновление их не подменит.
    const pending = this._api.signOut(this._session.accessToken);

    this.signOut();
    await pending;
  }

  signOut() {
    this._session.clear();
    this._reset();
  }

  async signOutAll() {
    const generation = this.generation;
    const res = await this._api.signOutAll();

    if (!res.error && generation === this.generation) this.signOut();

    return res;
  }

  enable2FA(data: ITwoFactorPasswords & { hint?: string }) {
    return this._api.enable2FA(data);
  }

  disable2FA(data: ITwoFactorPasswords) {
    return this._api.disable2FA(data);
  }

  private _nextAttempt() {
    this._controller.abort();
    this._controller = new AbortController();

    return ++this._attempt;
  }

  /** Сбросить попытку и состояние входа; поколение — по сессии. */
  private _reset() {
    this._nextAttempt();
    this._restoring = undefined;
    this.twoFactorToken = null;
    this.twoFactorHint = undefined;
    this.status = AuthStatus.Unauthenticated;
    this.generation = this._session.generation;
  }

  private async _authenticate(
    send: (signal: AbortSignal) => Promise<ApiResponse<AuthResult>>,
  ): Promise<ApiError | null> {
    const attempt = this._attempt;

    this.status = AuthStatus.Loading;

    return this._finish(attempt, await send(this._controller.signal));
  }

  private _finish(
    attempt: number,
    res: ApiResponse<AuthResult>,
  ): ApiError | null {
    if (attempt !== this._attempt) return null;

    if (res.error || !res.data) {
      this.status = AuthStatus.Unauthenticated;

      return res.error ?? new UnknownApiError();
    }

    if ("twoFactorToken" in res.data) {
      this.twoFactorToken = res.data.twoFactorToken;
      this.twoFactorHint = res.data.twoFactorHint;
      this.status = AuthStatus.Unauthenticated;

      return null;
    }

    return this._accept(res.data.tokens, attempt)
      ? null
      : new UnknownApiError("Некорректный ответ авторизации");
  }

  /** Принять токены попытки `attempt`; `false` — попытка устарела или ответ неполный. */
  private _accept(grant: TokenGrant, attempt: number) {
    if (attempt !== this._attempt) return false;

    if (!grant.accessToken || !grant.refreshToken) {
      this.status = AuthStatus.Unauthenticated;

      return false;
    }

    this._accepting = true;
    try {
      this._session.setTokens(grant);
    } finally {
      this._accepting = false;
    }
    this._reset();
    this.status = AuthStatus.Authenticated;

    return true;
  }

  private _restored(attempt: number, ok: boolean) {
    if (attempt !== this._attempt) return;

    this._restoring = undefined;
    this.status = ok ? AuthStatus.Authenticated : AuthStatus.Unauthenticated;
  }

  /** Токен сменился вне стора: обновление после временной ошибки, внешний выход. */
  private _onTokenChange(accessToken: string) {
    if (this._accepting) return;

    // Сменился владелец сессии: прежняя попытка входа и 2FA недействительны.
    if (this.generation !== this._session.generation) this._reset();

    if (
      accessToken &&
      this.status === AuthStatus.Unauthenticated &&
      !this.isTwoFactorRequired
    ) {
      this.status = AuthStatus.Authenticated;
    }
  }
}

export { AuthStore };
