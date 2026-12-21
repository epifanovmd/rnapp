import { createSocketProtocol } from "../contract";
import type { ISocketTransport } from "../transport";

type Handler = (...args: unknown[]) => void;

/** Как у транспорта по умолчанию. */
const DEFAULT_ACK_TIMEOUT_MS = 5_000;

export interface IFakeSocket extends ISocketTransport {
  /** Доставить событие сервера подписчикам. */
  fire: (event: string, ...args: unknown[]) => void;
  /** Подключение: статус `connected`, затем обработчики `onConnect`. */
  reconnect: () => void;
  /** Отправленные клиентом события (`room:subscribe` и т. п.). */
  emitted: Array<{ event: string; args: unknown[] }>;
}

/**
 * Фейковый транспорт для тестов моделей: подписки, отправка и
 * переподключение без сети. На событие с подтверждением отвечает
 * `{ ok: true }`; `emitWithAck` ждёт ответа, который даёт `emit` (его можно
 * подменить), не дольше таймаута — как транспорт.
 */
export const createFakeSocket = (): IFakeSocket => {
  const handlers = new Map<string, Set<Handler>>();
  const connectHandlers = new Set<() => void>();
  const emitted: IFakeSocket["emitted"] = [];

  const socket: IFakeSocket = {
    protocol: createSocketProtocol({ url: "" }),
    setSubscriptionFailure: () => {},
    state: { status: "connected", error: null },
    initialize: () => () => undefined,
    connect: async () => undefined,
    disconnect: () => undefined,
    on: (event, handler) => {
      const set = handlers.get(event) ?? new Set();

      set.add(handler as Handler);
      handlers.set(event, set);

      return () => set.delete(handler as Handler);
    },
    emit: (event, ...args) => {
      emitted.push({ event, args });

      const ack = args[args.length - 1];

      if (typeof ack === "function") ack({ ok: true });
    },
    emitWithAck: <TResponse>(
      event: string,
      data?: unknown,
      options?: { timeoutMs?: number },
    ) =>
      new Promise<TResponse>((resolve, reject) => {
        const timer = setTimeout(
          () => reject(new Error(`[FakeSocket] '${event}': ack timeout`)),
          options?.timeoutMs ?? DEFAULT_ACK_TIMEOUT_MS,
        );
        const ack = (response: TResponse) => {
          clearTimeout(timer);
          resolve(response);
        };

        if (data === undefined) socket.emit(event, ack);
        else socket.emit(event, data, ack);
      }),
    onConnect: handler => {
      connectHandlers.add(handler);

      return () => connectHandlers.delete(handler);
    },
    onDisconnect: () => () => undefined,
    onStatusChange: () => () => undefined,
    fire: (event, ...args) => {
      for (const handler of handlers.get(event) ?? []) handler(...args);
    },
    reconnect: () => {
      socket.state.status = "connected";
      for (const handler of connectHandlers) handler();
    },
    emitted,
  };

  return socket;
};
