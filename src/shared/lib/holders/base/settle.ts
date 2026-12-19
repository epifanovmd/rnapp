import {
  type HolderError,
  type IApiResponse,
  type IHolderError,
  type IHolderResult,
  isCancelError,
  toHolderError,
} from "../holder.types";

/** Исход запроса: данные, ошибка или отмена. */
export type Settled<TData, TError extends IHolderError> =
  | { kind: "success"; data: TData | null }
  | { kind: "error"; error: HolderError<TError> }
  | { kind: "canceled" };

const CANCELED = { kind: "canceled" } as const;

/** Исход «отменён» сразу при отмене сигнала. */
const whenAborted = (signal: AbortSignal): Promise<typeof CANCELED> =>
  new Promise(resolve => {
    if (signal.aborted) resolve(CANCELED);
    else signal.addEventListener("abort", () => resolve(CANCELED));
  });

const classify = async <TData, TError extends IHolderError>(
  run: () => Promise<IApiResponse<TData, TError>>,
): Promise<Settled<TData, TError>> => {
  try {
    const res = await run();

    if (isCancelError(res.error)) return CANCELED;
    if (res.error) return { kind: "error", error: res.error };

    return { kind: "success", data: res.data ?? null };
  } catch (e) {
    if (isCancelError(e)) return CANCELED;

    return { kind: "error", error: toHolderError(e) };
  }
};

/**
 * Выполняет запрос и классифицирует исход, не выбрасывая исключений.
 * Отмена — `error.isCanceled` в ответе, брошенная ошибка отмены или отмена
 * `signal`: исход приходит сразу, даже если запрос сигнал не учитывает.
 * Брошенное исключение (нарушение контракта `{ data } | { error }`) — ошибка
 * базовой формы `IHolderError`.
 */
export const settle = <TData, TError extends IHolderError>(
  run: () => Promise<IApiResponse<TData, TError>>,
  signal: AbortSignal,
): Promise<Settled<TData, TError>> =>
  Promise.race([classify(run), whenAborted(signal)]);

/** Результат, не применённый к холдеру: отменён или устарел. */
export const canceledResult = <
  TData,
  TError extends IHolderError,
>(): IHolderResult<TData, TError> => ({
  data: null,
  error: null,
  isCanceled: true,
});
