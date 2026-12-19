import { type IActivitySource } from "../holder.types";

/**
 * Расписание опроса: один таймер, пауза, пока приложение неактивно. Интервал
 * отсчитывается от конца последнего запроса (`restart`).
 */
export class PollingTimer {
  readonly interval: number;

  private readonly _activity?: IActivitySource;
  private _timer: ReturnType<typeof setTimeout> | null = null;
  private _lastRunAt = 0;
  private _unsubscribe: (() => void) | null = null;

  constructor(interval: number, activity?: IActivitySource) {
    this.interval = interval;
    this._activity = activity;
  }

  /** Приложение активно; без источника активности — всегда. */
  get isActive(): boolean {
    return this._activity?.isActive ?? true;
  }

  /**
   * Следить за активностью: уход в фон снимает таймер, возврат — `onActive`.
   * Прежняя подписка снимается.
   */
  watch(onActive: () => void) {
    this.unwatch();
    this._unsubscribe =
      this._activity?.onChange(isActive => {
        if (isActive) onActive();
        else this.clear();
      }) ?? null;
  }

  unwatch() {
    this._unsubscribe?.();
    this._unsubscribe = null;
  }

  /** Запрос закончился: `run` — через полный интервал. */
  restart(run: () => void) {
    this._lastRunAt = Date.now();
    this._schedule(this.interval, run);
  }

  /** Продолжить: `run` — через остаток интервала от конца последнего запроса. */
  resume(run: () => void) {
    this._schedule(
      Math.max(0, this.interval - (Date.now() - this._lastRunAt)),
      run,
    );
  }

  clear() {
    if (this._timer !== null) {
      clearTimeout(this._timer);
      this._timer = null;
    }
  }

  /** Неактивно — таймер не назначается: возврат вызовет `onActive`. */
  private _schedule(delay: number, run: () => void) {
    this.clear();
    if (!this.isActive) return;

    this._timer = setTimeout(() => {
      this._timer = null;
      run();
    }, delay);
  }
}
