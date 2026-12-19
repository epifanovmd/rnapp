const BASE_DELAY = 1000; // 1 → 2 → 4 → 8 → 10 с
const MAX_DELAY = 10_000;
/** Разброс задержки ±20%: клиенты после отказа сервера не приходят разом. */
const JITTER = 0.2;

/**
 * Повторы подключения, от которого отказался socket.io, с нарастающей
 * задержкой и случайным разбросом. Один таймер; `reset()` — после успеха.
 */
export class ReconnectScheduler {
  private _attempt = 0;
  private _timer: ReturnType<typeof setTimeout> | null = null;
  private readonly _random: () => number;

  constructor(random: () => number = Math.random) {
    this._random = random;
  }

  schedule(fn: () => void): void {
    if (this._timer !== null) return;

    const base = Math.min(BASE_DELAY * Math.pow(2, this._attempt), MAX_DELAY);
    const delay = Math.round(base * (1 + JITTER * (this._random() * 2 - 1)));

    this._attempt++;
    this._timer = setTimeout(() => {
      this._timer = null;
      fn();
    }, delay);
  }

  reset(): void {
    if (this._timer !== null) {
      clearTimeout(this._timer);
      this._timer = null;
    }

    this._attempt = 0;
  }
}
