import {
  action,
  computed,
  makeObservable,
  observable,
  runInAction,
} from "mobx";

import {
  type CancellablePromise,
  type HolderError,
  HolderStatus,
  type IApiResponse,
  type IHolderError,
  type IHolderResult,
  toHolderError,
} from "../holder.types";
import { canceledResult, settle } from "./settle";

/**
 * Шаги запроса для `BaseHolder._request`; все выполняются внутри action.
 * Исключение `onSuccess` (сбой разбора ответа) становится ошибкой запроса.
 * Остальные шаги — код холдера и не бросают: их исключение — ошибка
 * реализации и выходит наружу, а не маскируется под ошибку запроса.
 */
export interface IRequestHandlers<
  TResponse,
  TData,
  TError extends IHolderError,
> {
  /** Перевод в состояние загрузки — до вызова запроса. */
  onStart: () => void;
  /** Ответ без ошибки: применить и вернуть данные результата. */
  onSuccess: (data: TResponse | null) => TData | null;
  /** Ошибка ответа или брошенная: записать (`_commit`) и решить судьбу прежних данных. */
  onError: (error: HolderError<TError>) => void;
  /** Запрос отменён: вернуть состояние до запроса (`_restoreSettled` и параметры). */
  onCancel: () => void;
  /** Результат получен (успех или ошибка): запомнить параметры показанных данных. */
  onSettle?: () => void;
}

interface IActiveRequest {
  controller: AbortController;
  promise: CancellablePromise | null;
  onCancel: () => void;
  /**
   * Вытесняемый запрос — до начала этого (`onStart`): состояние ещё его, и
   * отмена в этот момент возвращает состояние до него.
   */
  superseded: IActiveRequest | null;
}

const abortRequest = (request: IActiveRequest) => {
  request.controller.abort();

  try {
    request.promise?.cancel?.();
  } catch {
    // Отмена уже выполнена сигналом; сбой `cancel()` промиса не мешает восстановлению.
  }
};

interface ISettledState<TError extends IHolderError> {
  status: HolderStatus;
  error: HolderError<TError> | null;
}

/**
 * Основа холдеров чтения: статус, ошибка и конвейер запроса. Новый запрос
 * отменяет предыдущий (`AbortSignal` и `cancel()` промиса); применяется только
 * ответ последнего. Отмена возвращает состояние, бывшее до запроса.
 */
export abstract class BaseHolder<TError extends IHolderError = IHolderError> {
  status = HolderStatus.Idle;
  error: HolderError<TError> | null = null;

  private _active: IActiveRequest | null = null;
  private _settled: ISettledState<TError> = {
    status: HolderStatus.Idle,
    error: null,
  };

  constructor() {
    makeObservable<this, "_commit">(this, {
      status: observable,
      error: observable.ref,

      isIdle: computed,
      isLoading: computed,
      isRefreshing: computed,
      isBusy: computed,
      isSuccess: computed,
      isError: computed,
      isReady: computed,

      cancel: action.bound,
      _commit: action.bound,
    });
  }

  get isIdle() {
    return this.status === HolderStatus.Idle;
  }

  get isLoading() {
    return this.status === HolderStatus.Loading;
  }

  get isRefreshing() {
    return this.status === HolderStatus.Refreshing;
  }

  /** Идёт любой запрос: первичный или фоновый. */
  get isBusy() {
    return this.isLoading || this.isRefreshing;
  }

  get isSuccess() {
    return this.status === HolderStatus.Success;
  }

  get isError() {
    return this.status === HolderStatus.Error;
  }

  /** Результат уже есть: данные или ошибка; фоновая перезагрузка его не скрывает. */
  get isReady() {
    return this.isSuccess || this.isError || this.isRefreshing;
  }

  /** Холдер уже получал результат: фоновая перезагрузка уместна. */
  protected get _hasSettled() {
    return this._settled.status !== HolderStatus.Idle;
  }

  /** Отменяет текущий запрос: ответ не применится, состояние — как до запроса. */
  cancel() {
    const active = this._abortActive();

    // Обработчик отмены (`abort`) мог запустить новый запрос — он и владеет состоянием.
    if (!active || this._active !== null) return;

    (active.superseded ?? active).onCancel();
    this._onRequestEnd();
  }

  /**
   * Запрос начался (до `onStart`). Синхронный шаг конвейера для подклассов:
   * не зависит от порядка реакций MobX.
   */
  protected _onRequestStart() {}

  /**
   * Запрос закончился: ответ, ошибка или отмена (`cancel()`, отмена ответом), в
   * том числе до отправки. Выполняется в action вместе с результатом — до
   * реакций на него. Вытеснение новым запросом и `reset()` концом не считаются:
   * за вытеснением сразу следует начало нового.
   */
  protected _onRequestEnd() {}

  /**
   * Синхронная запись состояния; запоминается как состояние «до запроса». Во
   * время идущего запроса (ручная запись данных) статус не публикуется: холдер
   * остаётся занят, а отмена вернёт записанное.
   */
  protected _commit(
    status: HolderStatus,
    error: HolderError<TError> | null = null,
  ) {
    this._settled = { status, error };
    if (this._active !== null) return;

    this.status = status;
    this.error = error;
  }

  /** Отмена текущего запроса без восстановления статуса (новый запрос или сброс). */
  protected _abortActive(): IActiveRequest | null {
    const active = this._active;

    if (!active) return null;

    this._active = null;
    abortRequest(active);

    return active;
  }

  protected _restoreSettled() {
    this.status = this._settled.status;
    this.error = this._settled.error;
  }

  protected async _request<TResponse, TData>(
    fn: (signal: AbortSignal) => Promise<IApiResponse<TResponse, TError>>,
    handlers: IRequestHandlers<TResponse, TData, TError>,
  ): Promise<IHolderResult<TData, TError>> {
    const { onCancel } = handlers;
    const request: IActiveRequest = {
      controller: new AbortController(),
      promise: null,
      onCancel: () => runInAction(onCancel),
      superseded: this._active,
    };

    // Новый запрос — владелец до отмены прежнего: обработчик `abort` прежнего
    // может запустить ещё один, и тогда последним будет он.
    this._active = request;
    if (request.superseded) abortRequest(request.superseded);
    if (this._active !== request) return canceledResult();
    request.superseded = null;

    this._onRequestStart();
    runInAction(handlers.onStart);

    // Реакция на начало запроса отменила или вытеснила его — запрос не уходит.
    if (this._active !== request) return canceledResult();

    const outcome = await settle(() => {
      const promise: CancellablePromise<IApiResponse<TResponse, TError>> = fn(
        request.controller.signal,
      );

      request.promise = promise;

      return promise;
    }, request.controller.signal);

    if (this._active !== request) return canceledResult();

    this._active = null;

    const fail = (error: HolderError<TError>): IHolderResult<TData, TError> => {
      handlers.onError(error);
      handlers.onSettle?.();

      return { data: null, error, isCanceled: false };
    };

    const apply = (): IHolderResult<TData, TError> => {
      if (outcome.kind === "canceled") {
        onCancel();

        return canceledResult<TData, TError>();
      }

      if (outcome.kind === "error") return fail(outcome.error);

      let data: TData | null;

      try {
        data = handlers.onSuccess(outcome.data);
      } catch (e) {
        // Сбой обработки ответа (select, keyExtractor) — ошибка, а не зависший Loading.
        return fail(toHolderError(e));
      }

      handlers.onSettle?.();

      return { data, error: null, isCanceled: false };
    };

    // Конец запроса — в том же action, до реакций: запрос, запущенный реакцией
    // на результат, начнётся уже после конца предыдущего.
    return runInAction(() => {
      const result = apply();

      this._onRequestEnd();

      return result;
    });
  }
}
