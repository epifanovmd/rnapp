import { isEqual } from "lodash";
import { action, makeObservable, observable, override } from "mobx";

import {
  EntityHolder,
  type IEntityHolderOptions,
} from "../entity/entity-holder";
import {
  type IActivitySource,
  type IHolderError,
  type IHolderResult,
} from "../holder.types";

const DEFAULT_INTERVAL = 5000;

export interface IPollingHolderOptions<
  TData,
  TArgs = void,
  TError extends IHolderError = IHolderError,
> extends IEntityHolderOptions<TData, TArgs, TError> {
  /** Пауза между ответом и следующим запросом, мс. */
  interval?: number;
  /**
   * Активность приложения: пока неактивно, опрос на паузе; при возврате —
   * сразу запрос, если интервал уже прошёл. Например, `IAppStateService`.
   */
  activity?: IActivitySource;
}

/**
 * Сущность с периодическим перезапросом. Ошибка запроса опрос не останавливает.
 * Расписание одно на все запросы и строится на шагах конвейера `BaseHolder`:
 * начало любого запроса (тик, ручной `load`/`refresh`, `refetch`) снимает таймер,
 * его конец (ответ, ошибка, отмена — в том числе до отправки) назначает
 * следующий запрос через интервал.
 */
export class PollingHolder<
  TData,
  TArgs = void,
  TError extends IHolderError = IHolderError,
> extends EntityHolder<TData, TArgs, TError> {
  isPolling = false;

  readonly interval: number;

  private readonly _activity?: IActivitySource;
  private _timer: ReturnType<typeof setTimeout> | null = null;
  private _lastFetchAt = 0;
  /** Аргументы текущего запуска; `null` — опрос остановлен. */
  private _poll: { args: TArgs } | null = null;
  /** Загрузка, отложенная до активации приложения. */
  private _pendingLoad = false;
  /** Подписка на активность приложения; снимается в `stop()`. */
  private _unsubscribeActivity: (() => void) | null = null;

  constructor(options?: IPollingHolderOptions<TData, TArgs, TError>) {
    super(options);
    this.interval = options?.interval ?? DEFAULT_INTERVAL;
    this._activity = options?.activity;

    makeObservable(this, {
      isPolling: observable,
      start: action.bound,
      stop: action.bound,
      refetch: action.bound,
      refresh: override,
      reset: override,
    });
  }

  /**
   * Запуск опроса. Новые аргументы или нет данных — сразу загрузка; те же
   * аргументы — следующий запрос по интервалу. Приложение неактивно — первая
   * загрузка откладывается до активации. Все запросы опроса — с этими
   * аргументами, даже если отмена вернула холдеру прежние.
   */
  start(args: TArgs) {
    this.stop();

    const isSameArgs =
      this._hasSettled && this.isFilled && isEqual(args, this.args);

    this.isPolling = true;
    this._poll = { args };
    this._pendingLoad = !isSameArgs;
    this._unsubscribeActivity =
      this._activity?.onChange(isActive => {
        if (isActive) this._resume(args);
        else this._clearTimer();
      }) ?? null;

    this._resume(args);
  }

  /** Остановка опроса: расписание снимается до отмены идущего запроса. */
  stop() {
    this._clearTimer();
    this._unsubscribeActivity?.();
    this._unsubscribeActivity = null;
    this._poll = null;
    this._pendingLoad = false;
    this.isPolling = false;
    this.cancel();
  }

  /**
   * Перезапрос по событию (сеть, возврат в приложение). Во время опроса —
   * сейчас, с аргументами опроса; ничего, если приложение неактивно, загрузка
   * отложена или запрос уже идёт. Без опроса — `refresh()`.
   */
  refetch() {
    const poll = this._poll;

    if (!poll) {
      this.refresh();

      return;
    }

    if (this._pendingLoad || !this._isActive || this.isBusy) return;

    this._tick(poll.args);
  }

  /**
   * Во время опроса ручная перезагрузка без аргументов — с аргументами запуска;
   * отложенная загрузка при этом выполняется.
   */
  override refresh(args?: TArgs): Promise<IHolderResult<TData, TError>> {
    const poll = this._poll;

    if (!poll || args !== undefined) return super.refresh(args);

    return this._loadWith(poll.args, true);
  }

  /** Сброс с остановкой опроса. */
  override reset() {
    this.stop();
    super.reset();
  }

  private get _isActive() {
    return this._activity?.isActive ?? true;
  }

  private _remaining() {
    return Math.max(0, this.interval - (Date.now() - this._lastFetchAt));
  }

  /**
   * Продолжить опрос: отложенная загрузка или следующий запрос по расписанию.
   * Идущий запрос не трогается — интервал назначится, когда холдер освободится.
   */
  private _resume(args: TArgs) {
    if (!this._isActive) return;

    if (this._pendingLoad) {
      this._pendingLoad = false;
      this._loadWith(args, false);

      return;
    }

    if (!this.isBusy) this._schedule(this._remaining(), args);
  }

  /** Любой запрос во время опроса: таймер не нужен, отложенная загрузка выполнена. */
  protected override _onRequestStart() {
    if (!this._poll) return;

    this._clearTimer();
    this._pendingLoad = false;
  }

  /** Любой запрос закончился (в том числе отменён): следующий — через интервал. */
  protected override _onRequestEnd() {
    const poll = this._poll;

    if (!poll) return;

    this._lastFetchAt = Date.now();
    this._schedule(this.interval, poll.args);
  }

  private _tick(args: TArgs) {
    this._loadWith(args, true);
  }

  private _schedule(delay: number, args: TArgs) {
    this._clearTimer();
    if (!this._isActive) return;

    this._timer = setTimeout(() => {
      this._timer = null;
      this._tick(args);
    }, delay);
  }

  private _clearTimer() {
    if (this._timer !== null) {
      clearTimeout(this._timer);
      this._timer = null;
    }
  }
}
