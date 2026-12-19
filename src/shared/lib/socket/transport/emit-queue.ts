import { type AppSocket } from "./socket.transport.types";

interface IQueuedEmit {
  send: (socket: AppSocket) => void;
  at: number;
}

export interface IEmitQueueLimits {
  /** Сколько отправок хранить; лишние — самые старые — отбрасываются. */
  maxSize: number;
  /** Сколько хранить отправку, мс: устаревшая после переподключения не уходит. */
  ttlMs: number;
}

const DEFAULT_LIMITS: IEmitQueueLimits = { maxSize: 100, ttlMs: 30_000 };

/** Отправки без соединения — до подключения, с лимитом размера и срока. */
export class EmitQueue {
  private _queue: IQueuedEmit[] = [];
  private readonly _limits: IEmitQueueLimits;

  constructor(limits: IEmitQueueLimits = DEFAULT_LIMITS) {
    this._limits = limits;
  }

  enqueue(send: (socket: AppSocket) => void): void {
    this._queue.push({ send, at: Date.now() });
    if (this._queue.length > this._limits.maxSize) this._queue.shift();
  }

  flush(socket: AppSocket): void {
    const expiredBefore = Date.now() - this._limits.ttlMs;

    this._queue
      .splice(0)
      .filter(item => item.at >= expiredBefore)
      .forEach(item => item.send(socket));
  }

  clear(): void {
    this._queue = [];
  }
}
