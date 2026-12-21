import type {
  ApiResponse,
  CancelablePromise,
  HttpRequest,
  RequestOptions,
} from "@shared/lib/http";

import { IMainHttpClient } from "./main.types";

const publicPaths = new Set([
  "/api/v1/auth/sign-in",
  "/api/v1/auth/sign-up",
  "/api/v1/auth/verify-2fa",
  "/api/v1/auth/request-reset-password",
  "/api/v1/auth/reset-password",
  "/api/v1/auth/refresh",
  "/api/v1/passkeys/generate-authentication-options",
  "/api/v1/passkeys/verify-authentication",
]);

/**
 * Адаптер orval: сгенерированный клиент зовёт `mainMutator`, тот берёт
 * HTTP-клиент из DI. Резолв только внутри вызова — на момент импорта
 * контейнер ещё пуст.
 *
 * Сигнатуру orval читает статически: два параметра здесь дают каждому
 * сгенерированному методу per-call аргумент `options`.
 */
export const mainMutator = <TData = unknown, TBody = unknown>(
  request: HttpRequest<TBody>,
  options?: RequestOptions,
): CancelablePromise<ApiResponse<TData>> =>
  IMainHttpClient.getInstance().request<TData, TBody>(
    request,
    publicPaths.has(request.url) ? { ...options, auth: false } : options,
  );
