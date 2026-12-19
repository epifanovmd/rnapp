import { createInjectDecorator, type SupportInitialize } from "@shared/lib/di";
import { type Socket as SocketIO } from "socket.io-client";

export type SocketEventHandler = (...args: any[]) => void;
export type SocketEventsMap = Record<string, SocketEventHandler>;
export type AppSocket = SocketIO<SocketEventsMap, SocketEventsMap>;

export type SocketConnectionStatus =
  "idle" | "connecting" | "connected" | "disconnected" | "error";

export interface SocketTransportState {
  status: SocketConnectionStatus;
  error: Error | null;
}

export type SocketStatusListener = (state: SocketTransportState) => void;

export interface IEmitWithAckOptions {
  /** Сколько ждать подтверждения сервера, мс; по умолчанию — из конфига транспорта. */
  timeoutMs?: number;
}

export const ISocketTransport =
  createInjectDecorator<ISocketTransport>("ISocketTransport");

export interface ISocketTransport extends SupportInitialize {
  readonly state: SocketTransportState;

  initialize(): () => void;
  connect(): Promise<void>;
  disconnect(): void;

  on<TArgs extends any[]>(
    event: string,
    handler: (...args: TArgs) => void,
  ): () => void;

  /**
   * Отправка без подтверждения. Без соединения — в очередь до подключения
   * (с лимитом и сроком): доставка не гарантирована.
   */
  emit<TArgs extends any[]>(event: string, ...args: TArgs): void;

  /**
   * Отправка с подтверждением сервера: ответ — результат промиса. Без
   * соединения или без ответа за `timeoutMs` — reject. Не повторяет: повтор
   * неидемпотентной операции решает вызывающий.
   */
  emitWithAck<TResponse = unknown>(
    event: string,
    data?: unknown,
    options?: IEmitWithAckOptions,
  ): Promise<TResponse>;

  onConnect(handler: () => void): () => void;
  onDisconnect(handler: (reason: string) => void): () => void;
  onStatusChange(listener: SocketStatusListener): () => void;
}
