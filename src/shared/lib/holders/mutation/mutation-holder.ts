import {
  action,
  computed,
  makeObservable,
  observable,
  runInAction,
} from "mobx";

import { canceledResult, settle, type Settled } from "../base/settle";
import {
  type HolderError,
  type IApiResponse,
  type IHolderError,
  type IHolderResult,
  type IRequestContext,
  RequestStatus,
  toHolderError,
} from "../holder.types";

/** Контекст мутации: сигнал отмены и прогресс отправки. */
export interface IMutationContext extends IRequestContext {
  /** Доля выполненного 0..1 — `progress` холдера. */
  onProgress: (ratio: number) => void;
}

export type MutationFn<
  TArgs,
  TData,
  TError extends IHolderError = IHolderError,
> = (
  args: TArgs,
  context: IMutationContext,
) => Promise<IApiResponse<TData, TError>>;

/** Откат оптимистичного изменения. */
export type Rollback = () => void;

/**
 * Колбэки мутации. Промис колбэка дожидается: статус остаётся `Loading`, пока
 * он не завершится. Исключение в колбэке — ошибка мутации. При отмене не вызываются.
 */
export interface IMutationCallbacks<
  TArgs,
  TData,
  TError extends IHolderError = IHolderError,
> {
  /**
   * Оптимистичное изменение до запроса (синхронно в `mutate`); возвращает
   * откат. Откат — при ошибке запроса (до `onError`) и, с `rollbackOnCancel`,
   * при отмене (`cancel`, `reset`) до ответа; после успешного ответа не
   * вызывается. Исключение изменения — ошибка мутации без запроса; исключение
   * отката — ошибка мутации (в том числе отменённой).
   */
  optimistic?: (args: TArgs) => Rollback | void;
  /** Ответ без ошибки, в том числе пустой. */
  onSuccess?: (data: TData | null, args: TArgs) => unknown;
  onError?: (error: HolderError<TError>, args: TArgs) => unknown;
  onSettled?: (result: IHolderResult<TData, TError>, args: TArgs) => unknown;
}

export interface IMutationHolderOptions<
  TArgs,
  TData,
  TError extends IHolderError = IHolderError,
> extends IMutationCallbacks<TArgs, TData, TError> {
  mutationFn?: MutationFn<TArgs, TData, TError>;
  /**
   * Откатывать оптимистичное изменение при отмене (`cancel`, `reset`) до
   * ответа. По умолчанию нет: результат отменённой мутации неизвестен —
   * запрос мог дойти до сервера.
   */
  rollbackOnCancel?: boolean;
}

const CANCELED = { kind: "canceled" } as const;

/** Завершённый (не отменённый) исход. */
type Completed<TData, TError extends IHolderError> = Exclude<
  Settled<TData, TError>,
  { kind: "canceled" }
>;

const toResult = <TData, TError extends IHolderError>(
  outcome: Completed<TData, TError>,
): IHolderResult<TData, TError> =>
  outcome.kind === "error"
    ? { data: null, error: outcome.error, isCanceled: false }
    : { data: outcome.data, error: null, isCanceled: false };

interface ICall {
  controller: AbortController;
  /** Порядковый номер вызова: итог более раннего не перекрывает итог более позднего. */
  seq: number;
}

/** Статус самого позднего завершённого вызова — к нему возвращает отмена. */
interface ISettledState<TError extends IHolderError> {
  status: RequestStatus;
  error: HolderError<TError> | null;
  seq: number;
}

/**
 * Изменяющая операция. Параллельные вызовы не отменяют друг друга (запрос на
 * сервере уже идёт). Статус и ошибка — последнего вызова; `data` — самого
 * позднего завершённого успешного `mutate` (`run` её не меняет).
 */
export class MutationHolder<
  TArgs = void,
  TData = void,
  TError extends IHolderError = IHolderError,
> {
  data: TData | null = null;
  status = RequestStatus.Idle;
  error: HolderError<TError> | null = null;
  /** Аргументы последнего вызова `mutate`. */
  variables: TArgs | undefined = undefined;
  /** Прогресс последнего вызова 0..1; `null` — не сообщался. */
  progress: number | null = null;

  private readonly _options: IMutationHolderOptions<TArgs, TData, TError>;
  private readonly _calls = new Set<ICall>();
  private _latest: ICall | null = null;
  private _seq = 0;
  /** Номер вызова, чьи данные в `data`: более ранний их не перекрывает. */
  private _dataSeq = 0;
  private _settled: ISettledState<TError> = {
    status: RequestStatus.Idle,
    error: null,
    seq: 0,
  };

  constructor(options?: IMutationHolderOptions<TArgs, TData, TError>) {
    this._options = options ?? {};

    makeObservable(this, {
      data: observable.ref,
      status: observable,
      error: observable.ref,
      variables: observable.ref,
      progress: observable,

      isIdle: computed,
      isLoading: computed,
      isBusy: computed,
      isSuccess: computed,
      isError: computed,

      mutate: action.bound,
      run: action.bound,
      cancel: action.bound,
      reset: action.bound,
    });
  }

  get isIdle() {
    return this.status === RequestStatus.Idle;
  }

  get isLoading() {
    return this.status === RequestStatus.Loading;
  }

  /** Совместимость с `CombinedHolder`: у мутации нет фоновой загрузки. */
  get isBusy() {
    return this.isLoading;
  }

  get isSuccess() {
    return this.status === RequestStatus.Success;
  }

  get isError() {
    return this.status === RequestStatus.Error;
  }

  /** Вызов `mutationFn` с колбэками; данные — в `data`. */
  mutate(args: TArgs): Promise<IHolderResult<TData, TError>> {
    const { mutationFn, optimistic, rollbackOnCancel } = this._options;
    /** Откат ещё возможен: ответа об успехе не было. */
    let rollback: Rollback | void;

    /** Откат; исключение отката — ошибка мутации. */
    const undo = (): HolderError<TError> | null => {
      const pending = rollback;

      rollback = undefined;
      if (!pending) return null;

      try {
        runInAction(pending);

        return null;
      } catch (e) {
        return toHolderError(e);
      }
    };

    this.variables = args;

    return this._execute(
      context => {
        if (!mutationFn) {
          throw new Error("[MutationHolder] mutationFn is not configured.");
        }

        rollback = optimistic?.(args);

        // Успешный ответ подтверждает изменение сразу: отмена после него не откатит.
        return mutationFn(args, context).then(response => {
          if (!response.error) rollback = undefined;

          return response;
        });
      },
      (outcome, signal) => {
        const failure = outcome.kind === "error" ? undo() : null;

        return this._runCallbacks(
          failure ? { kind: "error", error: failure } : outcome,
          args,
          signal,
        );
      },
      data => data,
      () => (rollbackOnCancel ? undo() : null),
    );
  }

  /**
   * Разовая операция через общий холдер (один холдер на операции стора):
   * статус и ошибка общие, данные — только в результате, без колбэков.
   */
  run<TResult>(
    fn: (context: IMutationContext) => Promise<IApiResponse<TResult, TError>>,
  ): Promise<IHolderResult<TResult, TError>> {
    return this._execute(fn, async outcome => outcome);
  }

  /**
   * Отменяет идущие вызовы: их ответы не применятся, колбэки не продолжатся.
   * Отменён последний вызов — статус возвращается к итогу самого позднего
   * завершённого вызова (в том числе параллельного); последний уже завершён —
   * его итог сохраняется. `data` отмена не меняет.
   */
  cancel() {
    this._calls.forEach(call => call.controller.abort());
    this._calls.clear();

    if (this._latest !== null) {
      this._latest = null;
      this._restoreSettled();
    }
  }

  reset() {
    this.cancel();
    this.variables = undefined;
    this.data = null;
    this._dataSeq = this._seq;
    this._settled = { status: RequestStatus.Idle, error: null, seq: this._seq };
    this._restoreSettled();
  }

  private _restoreSettled() {
    this.status = this._settled.status;
    this.error = this._settled.error;
    this.progress = null;
  }

  private async _execute<TResult>(
    fn: (context: IMutationContext) => Promise<IApiResponse<TResult, TError>>,
    finish: (
      outcome: Completed<TResult, TError>,
      signal: AbortSignal,
    ) => Promise<Settled<TResult, TError>>,
    toData?: (data: TResult | null) => TData | null,
    /** Вызов отменён; ошибка — отмена не удалась, итог вызова — она. */
    onCanceled?: () => HolderError<TError> | null,
  ): Promise<IHolderResult<TResult, TError>> {
    const call: ICall = { controller: new AbortController(), seq: ++this._seq };
    const isLatest = () => this._latest === call;

    this._calls.add(call);
    this._latest = call;
    this.status = RequestStatus.Loading;
    this.error = null;
    this.progress = null;

    const context: IMutationContext = {
      signal: call.controller.signal,
      onProgress: ratio => {
        if (isLatest()) runInAction(() => (this.progress = ratio));
      },
    };

    const response = await settle(() => fn(context), call.controller.signal);
    const outcome =
      response.kind === "canceled" || call.controller.signal.aborted
        ? response
        : await finish(response, call.controller.signal);
    const aborted = call.controller.signal.aborted;

    this._calls.delete(call);

    let result: IHolderResult<TResult, TError>;

    if (aborted || outcome.kind === "canceled") {
      const failure = onCanceled?.();

      if (!failure) {
        if (isLatest()) {
          this._latest = null;
          runInAction(() => this._restoreSettled());
        }

        return canceledResult();
      }

      result = { data: null, error: failure, isCanceled: false };
    } else {
      result = toResult(outcome);
    }

    runInAction(() => {
      if (!result.error && toData && call.seq > this._dataSeq) {
        this.data = toData(result.data);
        this._dataSeq = call.seq;
      }

      if (call.seq > this._settled.seq) {
        this._settled = {
          status: result.error ? RequestStatus.Error : RequestStatus.Success,
          error: result.error,
          seq: call.seq,
        };
      }

      // Последний вызов или ничего не идёт — итог виден сразу.
      if (isLatest() || this._latest === null) {
        this._latest = null;
        this._restoreSettled();
      }
    });

    return result;
  }

  /**
   * Колбэки по порядку: `onSuccess` → (`onError` при ошибке) → `onSettled`.
   * Отмена между шагами прерывает цепочку; исключение колбэка — ошибка мутации,
   * `onSettled` выполняется и после исключения в `onError`.
   */
  private async _runCallbacks(
    outcome: Completed<TData, TError>,
    args: TArgs,
    signal: AbortSignal,
  ): Promise<Settled<TData, TError>> {
    const { onSuccess, onError, onSettled } = this._options;
    let current: Completed<TData, TError> = outcome;

    const step = async (callback: () => unknown) => {
      if (signal.aborted) return false;

      try {
        await callback();
      } catch (e) {
        current = { kind: "error", error: toHolderError(e) };
      }

      return !signal.aborted;
    };

    if (current.kind === "success") {
      const { data } = current;

      if (!(await step(() => onSuccess?.(data, args)))) return CANCELED;
    }

    if (current.kind === "error") {
      const { error } = current;

      if (!(await step(() => onError?.(error, args)))) return CANCELED;
    }

    const settled = toResult(current);

    if (!(await step(() => onSettled?.(settled, args)))) return CANCELED;

    return current;
  }
}
