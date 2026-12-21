import {
  DEFAULT_REFRESH_BUFFER_SECONDS,
  EMPTY_TOKENS,
  ISessionPlatform,
  ITokenSession,
  ITokenStorage,
  TokenGrant,
  TokenPair,
  TokenSessionConfig,
  toTokenPair,
} from "./session.types";
import { MemoryTokenStorage } from "./storage/memory-token-storage";
import { webSessionPlatform } from "./web-session-platform";

/** Предел `setTimeout` (~24,8 суток): большее значение сработало бы сразу. */
const MAX_TIMER_DELAY = 2 ** 31 - 1;

/** Пауза перед первым повтором после временной ошибки refresh. */
const TRANSIENT_RETRY_MS = 10_000;

/** Потолок паузы между повторами. */
const MAX_RETRY_MS = 60_000;

/** Пауза перед повтором: удвоение от попытки к попытке и разброс до −20 %. */
const retryDelay = (attempt: number, random = Math.random()): number =>
  Math.min(MAX_RETRY_MS, TRANSIENT_RETRY_MS * 2 ** attempt) *
  (0.8 + random * 0.2);

const noop = () => {};

const rejectAll = () => true;

const hasSession = (tokens: TokenPair) =>
  !!(tokens.accessToken || tokens.refreshToken);

/**
 * Хранение и обновление токенов. Специфика бэкенда приходит конфигом: чем
 * обновлять, где хранить, за сколько до истечения обновлять.
 *
 * - Срок берётся из ответа бэкенда (`expiresIn`), токен не разбирается.
 * - Тихое обновление по таймеру до истечения; в скрытой вкладке таймер
 *   ждёт, при возвращении токен проверяется сразу.
 * - Параллельные вызовы делят одно обновление, вкладки — одну блокировку
 *   (Web Locks): кто дождался её, сперва проверяет, не обновила ли токены
 *   другая вкладка.
 * - Отказ бэкенда (`isSessionRejected`) очищает сессию и поднимает
 *   `onSessionExpired`; временная ошибка оставляет токены и повторяется.
 */
export class TokenSession implements ITokenSession {
  private _tokens: TokenPair = EMPTY_TOKENS;
  private _refreshing: Promise<void> | null = null;
  private _timer: ReturnType<typeof setTimeout> | undefined;
  /** Вход, замена владельца и выход меняют поколение. Ротация сохраняет его. */
  private _generation = 0;
  /** Отменяется при смене владельца сессии: запросы старого владельца гаснут. */
  private _owner = new AbortController();
  private _disposed = false;
  /** Номер повтора после временной ошибки; 0 — сбоев нет. */
  private _retry = 0;
  private readonly _platform: ISessionPlatform;
  private readonly _unsubscribeWake: (() => void) | undefined;
  private readonly _storage: ITokenStorage;
  private readonly _bufferSeconds: number;
  private readonly _autoRefresh: boolean;
  private readonly _tokenListeners = new Set<(accessToken: string) => void>();
  private readonly _expiredListeners = new Set<() => void>();
  private readonly _unsubscribeStorage: (() => void) | undefined;

  constructor(private readonly _config: TokenSessionConfig) {
    this._platform = _config.platform ?? webSessionPlatform;
    this._storage = _config.storage ?? new MemoryTokenStorage();
    this._bufferSeconds =
      _config.refreshBufferSeconds ?? DEFAULT_REFRESH_BUFFER_SECONDS;
    this._autoRefresh = _config.autoRefresh ?? true;
    this._tokens = this._read();
    this._unsubscribeStorage = this._storage.subscribe?.(tokens =>
      this._adoptExternal(tokens),
    );

    this._unsubscribeWake = this._autoRefresh
      ? this._platform.onWake(this._onWake)
      : undefined;
  }

  get generation(): number {
    return this._generation;
  }

  get sessionSignal(): AbortSignal {
    return this._owner.signal;
  }

  get expiresAt(): number | undefined {
    return this._tokens.expiresAt;
  }

  get accessToken(): string {
    return this._tokens.accessToken;
  }

  get tokens(): TokenPair {
    return this._tokens;
  }

  get isAuthorized(): boolean {
    return !!this._tokens.accessToken;
  }

  get sessionId(): string | undefined {
    return this._tokens.sessionId;
  }

  setTokens(grant: TokenGrant): void {
    if (this._disposed) return;
    this._replaceOwner();
    this._save(grant);
  }

  clear(): void {
    if (this._disposed) return;
    this._replaceOwner();
    this._storage.clear();
    this._applyTokens(EMPTY_TOKENS);
  }

  async restoreSession(): Promise<boolean> {
    this._applyTokens(this._read());

    if (!this._tokens.refreshToken) return false;

    try {
      await this._forceRefresh();
    } catch {
      return false;
    }

    return this.isAuthorized;
  }

  ensureFreshToken(): Promise<void> {
    if (!this._needsRefresh()) return Promise.resolve();

    return this._forceRefresh();
  }

  refreshToken(): Promise<void> {
    return this._forceRefresh();
  }

  onTokenChange(listener: (accessToken: string) => void): () => void {
    this._tokenListeners.add(listener);
    listener(this._tokens.accessToken);

    return () => {
      this._tokenListeners.delete(listener);
    };
  }

  onSessionExpired(listener: () => void): () => void {
    this._expiredListeners.add(listener);

    return () => {
      this._expiredListeners.delete(listener);
    };
  }

  dispose(): void {
    this._disposed = true;
    this._generation++;
    this._owner.abort();
    this._unsubscribeStorage?.();
    this._unsubscribeWake?.();
    clearTimeout(this._timer);
  }

  private _read(): TokenPair {
    return this._storage.read() ?? EMPTY_TOKENS;
  }

  /** В общем хранилище всё ещё `token`; иначе принять запись другой вкладки. */
  private _isCurrent(token: string): boolean {
    const latest = this._read();

    if (latest.refreshToken === token) return true;
    this._adoptExternal(latest);

    return false;
  }

  /** Новый владелец: старое поколение теряет общий refresh и повторы. */
  private _replaceOwner(): void {
    const previous = this._owner;

    this._owner = new AbortController();
    this._generation++;
    this._refreshing = null;
    this._retry = 0;
    previous.abort();
  }

  private _save(grant: TokenGrant): void {
    const tokens = toTokenPair(grant, Date.now(), this._bufferSeconds);

    this._retry = 0;
    this._storage.write(tokens);
    this._applyTokens(tokens);
  }

  private _needsRefresh(): boolean {
    const { accessToken, refreshToken, refreshAt } = this._tokens;

    if (!refreshToken) return false;
    if (!accessToken) return true;

    return refreshAt !== undefined && Date.now() >= refreshAt;
  }

  /** Вкладку вернули или сеть появилась: таймер мог пропустить свой срок. */
  private readonly _onWake = (): void => {
    if (!this._platform.isActive()) return;

    const pending = this._retry
      ? this._forceRefresh()
      : this.ensureFreshToken();

    pending.catch(noop);
  };

  private _schedule(): void {
    clearTimeout(this._timer);
    this._timer = undefined;

    const { refreshAt, refreshToken } = this._tokens;

    if (!this._autoRefresh || refreshAt === undefined || !refreshToken) return;

    const delay = Math.min(
      Math.max(0, refreshAt - Date.now()),
      MAX_TIMER_DELAY,
    );

    this._timer = setTimeout(() => {
      // Скрытая вкладка не обновляет: токен ей пришлёт видимая, а сама она
      // проверит срок, когда её откроют.
      if (this._platform.isActive()) {
        if (!this._needsRefresh()) this._schedule();
        else this.ensureFreshToken().catch(noop);
      }
    }, delay);
  }

  /** Временная ошибка: проверить срок ещё раз чуть позже. */
  private _scheduleRetry(): void {
    if (!this._autoRefresh) return;

    clearTimeout(this._timer);
    this._timer = setTimeout(() => {
      if (this._platform.isActive()) this._forceRefresh().catch(noop);
    }, retryDelay(this._retry++));
  }

  /**
   * Токены изменились в другой вкладке. Обратно не пишем, а их пропажу
   * считаем концом сессии — так выход в одной вкладке доходит до остальных.
   */
  private _adoptExternal(tokens: TokenPair | null): void {
    const next = tokens ?? EMPTY_TOKENS;
    const had = hasSession(this._tokens);

    // Без полной пары той же сессии нельзя доказать, что владелец прежний.
    if (
      !next.accessToken ||
      !next.sessionId ||
      next.sessionId !== this.sessionId
    )
      this._replaceOwner();
    this._applyTokens(next, true);

    if (had && !hasSession(next)) this._notifyExpired();
  }

  private _notifyExpired(): void {
    this._expiredListeners.forEach(listener => listener());
  }

  private _applyTokens(tokens: TokenPair, external = false): void {
    const changed = tokens.accessToken !== this._tokens.accessToken;

    this._tokens = tokens;
    this._schedule();

    if (changed || external) {
      Array.from(this._tokenListeners).forEach(listener =>
        listener(tokens.accessToken),
      );
    }
  }

  private _forceRefresh(): Promise<void> {
    if (this._disposed) return Promise.reject(new Error("Session disposed"));
    if (this._refreshing) return this._refreshing;
    const generation = this._generation;
    const startedWith = this._tokens.refreshToken;
    const task = () =>
      generation === this._generation
        ? this._doRefresh(startedWith)
        : Promise.resolve();
    const name = this._config.lockName;
    const pending = (
      name ? this._platform.withLock(name, task) : task()
    ).finally(() => {
      if (this._refreshing === pending) this._refreshing = null;
    });

    if (generation === this._generation) this._refreshing = pending;

    return pending;
  }

  private async _doRefresh(startedWith: string): Promise<void> {
    // Пока ждали блокировку, другая вкладка обновила токены и прислала их.
    if (
      this._tokens.refreshToken !== startedWith &&
      !this._needsRefresh() &&
      this.isAuthorized
    ) {
      return;
    }

    // Хранилище общее для вкладок: в нём самый свежий refresh-токен.
    const latest = this._read();
    const { refreshToken } = latest;

    // Другая вкладка вышла, событие ещё не дошло.
    if (!refreshToken && startedWith) {
      this._adoptExternal(null);

      return;
    }

    // Другая вкладка уже обменяла токен.
    if (refreshToken !== startedWith && this._tokens.accessToken) {
      const hasKnownOwner = !!this.sessionId;

      this._adoptExternal(latest);
      if (hasKnownOwner || !latest.accessToken) return;
    }

    // Обновлять нечем: это не конец сессии, а её отсутствие.
    if (!refreshToken) {
      this.clear();
      throw new Error("No refresh token available");
    }

    const generation = this._generation;
    const origin = this._tokens.refreshToken;

    try {
      const grant = await this._config.refresh(refreshToken);

      // Пока шёл запрос, сессию закрыли: ответ уже не нужен.
      if (generation !== this._generation) return;

      if (
        this._tokens.refreshToken !== origin ||
        !this._isCurrent(refreshToken)
      )
        return;
      if (
        grant.sessionId &&
        this.sessionId &&
        grant.sessionId !== this.sessionId
      )
        this._replaceOwner();
      this._save(grant);
    } catch (error) {
      if (
        generation !== this._generation ||
        this._tokens.refreshToken !== origin ||
        !this._isCurrent(refreshToken)
      )
        throw error;

      if ((this._config.isSessionRejected ?? rejectAll)(error)) {
        this.clear();
        this._notifyExpired();
      } else {
        this._scheduleRetry();
      }

      throw error;
    }
  }
}
