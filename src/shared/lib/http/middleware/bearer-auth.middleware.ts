import type { ITokenSource } from "../contract";
import { CanceledError, type HttpError, isHttpError } from "../core/errors";
import type { HttpMiddleware } from "../core/middleware";
import type { RequestContext } from "../core/types";

declare module "../core/types" {
  interface RequestOptions {
    /** `false` — без токена и без повтора по 401. */
    auth?: boolean;
    /** Явное разрешение повтора записи с гарантией идемпотентности. */
    replayUnauthorized?: boolean;
  }
}

export interface BearerAuthOptions {
  header?: string;
  scheme?: string;
  /** Разрешить обновление и повтор безопасных запросов при 401. По умолчанию да. */
  retryOnUnauthorized?: boolean;
  /** Коды 401 бэкенда, после которых запись тоже можно повторить (сервер её не выполнял). */
  canReplay?: (code: string) => boolean;
}

/** Методы без побочных эффектов: их повтор после 401 безопасен. */
const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/** Повтор после 401: явное разрешение запроса, безопасный метод или код из политики клиента. */
const isReplayAllowed = (
  ctx: RequestContext,
  error: HttpError,
  canReplay: BearerAuthOptions["canReplay"],
): boolean =>
  ctx.options.replayUnauthorized ??
  (SAFE_METHODS.has((ctx.request.method ?? "GET").toUpperCase()) ||
    !!canReplay?.(error.code));

/** Текущий access-токен ещё можно отправить: он есть и срок не вышел. */
const hasUsableToken = (source: ITokenSource, now = Date.now()): boolean =>
  !!source.accessToken &&
  (source.expiresAt === undefined || source.expiresAt > now);

/**
 * Подставляет access-токен, а на 401 допускает один повтор по политике клиента.
 * Запрос привязан к сессии (`sessionSignal`) до первого await: её смена отменяет
 * запрос на любом шаге. Параллельные 401 ждут одно обновление; запоздавший 401
 * со старым токеном повторяется с текущим без обновления. Ставится ниже
 * `queryRace`, иначе повтор считался бы новым участником гонки.
 */
export const bearerAuth = (
  tokenSource: ITokenSource,
  options: BearerAuthOptions = {},
): HttpMiddleware => {
  const {
    header = "Authorization",
    scheme = "Bearer",
    retryOnUnauthorized = true,
    canReplay,
  } = options;

  let refreshing: Promise<void> | null = null;

  /** Одно обновление на все параллельные 401. */
  const refreshOnce = (): Promise<void> => {
    refreshing ??= tokenSource.refreshToken().finally(() => {
      refreshing = null;
    });

    return refreshing;
  };

  /** Пишет заголовок авторизации, если токен есть; возвращает подставленный токен. */
  const applyToken = (ctx: RequestContext): string => {
    const token = tokenSource.accessToken;

    if (token) {
      ctx.request.headers = {
        ...ctx.request.headers,
        [header]: `${scheme} ${token}`,
      };
    }

    return token;
  };

  return async (ctx, next) => {
    if (ctx.options.auth === false) return next();

    const owner = tokenSource.sessionSignal;

    ctx.state.sessionSignal ??= owner;

    /** Запрос отменён или сессия, к которой он привязан, сменилась. */
    const ensureOwner = () => {
      if (
        ctx.signal.aborted ||
        owner?.aborted ||
        ctx.state.sessionSignal !== owner
      ) {
        throw new CanceledError();
      }
    };
    const send = async () => {
      const response = await next();

      ensureOwner();

      return response;
    };
    const cancel = () => ctx.cancel("Session changed");

    ensureOwner();
    owner?.addEventListener("abort", cancel, { once: true });

    try {
      try {
        await tokenSource.ensureFreshToken();
      } catch (error) {
        // Упреждающее обновление не удалось: живой токен ещё можно отправить.
        ensureOwner();
        if (!hasUsableToken(tokenSource)) throw error;
      }

      ensureOwner();
      const sentToken = applyToken(ctx);

      try {
        return await send();
      } catch (error) {
        ensureOwner();

        const shouldRetry =
          retryOnUnauthorized &&
          !!sentToken &&
          !ctx.state.replayed &&
          isHttpError(error) &&
          error.status === 401 &&
          isReplayAllowed(ctx, error, canReplay);

        if (!shouldRetry) throw error;

        ctx.state.replayed = true;

        // Токен не менялся — обновить; уже обновили другие — повторить без refresh.
        if (tokenSource.accessToken === sentToken) {
          try {
            await refreshOnce();
          } catch {
            ensureOwner();
            throw error;
          }
        }

        ensureOwner();
        if (!applyToken(ctx)) throw error;

        return await send();
      }
    } finally {
      owner?.removeEventListener("abort", cancel);
    }
  };
};
