import type { IAppStateService } from "@shared/lib/app-state";
import type { INetworkStatusService } from "@shared/lib/network";

import type { ITokenProvider } from "../../contract";
import { createSocketProtocol } from "../../contract";
import { SocketTransport } from "../socket.transport";
import type { AppSocket } from "../socket.transport.types";
import type { ISocketFactory, SocketAuthProvider } from "../socket-factory";
import type { ISocketTransportConfig } from "../socket-transport.config";
import { testRuntime } from "./test-runtime";

type Handler = (...args: unknown[]) => void;

/**
 * Фейковый socket.io-клиент. Как настоящий: `active` — клиент сам будет
 * переподключаться; отказ middleware и разрыв сервером его снимают;
 * `disconnect()` живого соединения сообщает `disconnect`.
 */
export const createIoSocket = (auth: SocketAuthProvider) => {
  const handlers = new Map<string, Set<Handler>>();
  const managerHandlers = new Map<string, Set<Handler>>();
  const fire = (event: string, ...args: unknown[]) =>
    [...(handlers.get(event) ?? [])].forEach(handler => handler(...args));

  const socket = {
    active: false,
    connected: false,
    emitted: [] as Array<{ event: string; args: unknown[] }>,
    connectCalls: 0,
    /** Менеджер соединения: события попыток переподключения. */
    io: {
      on: (event: string, handler: Handler) => {
        managerHandlers.set(
          event,
          (managerHandlers.get(event) ?? new Set()).add(handler),
        );
      },
      off: (event: string, handler: Handler) => {
        managerHandlers.get(event)?.delete(handler);
      },
    },
    on: (event: string, handler: Handler) => {
      handlers.set(event, (handlers.get(event) ?? new Set()).add(handler));

      return socket;
    },
    once: (event: string, handler: Handler) => {
      const wrapped = Object.assign(
        (...args: unknown[]) => {
          socket.off(event, handler);
          handler(...args);
        },
        { fn: handler },
      );

      return socket.on(event, wrapped);
    },
    off: (event: string, handler: Handler) => {
      handlers.get(event)?.forEach(item => {
        if (item === handler || (item as { fn?: Handler }).fn === handler) {
          handlers.get(event)?.delete(item);
        }
      });

      return socket;
    },
    removeAllListeners: () => {
      handlers.clear();

      return socket;
    },
    emit: (event: string, ...args: unknown[]) => {
      socket.emitted.push({ event, args });

      return socket;
    },
    connect: () => {
      socket.connectCalls++;
      socket.active = true;

      return socket;
    },
    disconnect: () => {
      const wasConnected = socket.connected;

      socket.active = false;
      socket.connected = false;
      if (wasConnected) fire("disconnect", "io client disconnect");

      return socket;
    },
    /** Данные handshake, которые клиент отправил бы серверу. */
    handshake: () =>
      new Promise<object>(resolve => {
        auth(resolve);
      }),
    accept: () => {
      socket.connected = true;
      fire("connect");
    },
    /** Отказ middleware: клиент сам больше не переподключается. */
    reject: (message: string) => {
      socket.active = false;
      fire("connect_error", new Error(message));
    },
    /** socket.io начал очередную попытку переподключения. */
    startAttempt: () =>
      managerHandlers.get("reconnect_attempt")?.forEach(handler => handler()),
    /** Сетевая ошибка: клиент переподключится сам. */
    transportError: () => fire("connect_error", new Error("websocket error")),
    kick: () => {
      socket.active = false;
      socket.connected = false;
      fire("disconnect", "io server disconnect");
    },
    /** Ответ сервера на последнее событие `event` с подтверждением. */
    ack: (event: string, response: unknown) => {
      const sent = socket.emitted.filter(item => item.event === event).at(-1);
      const callback = sent?.args.at(-1);

      if (typeof callback === "function") callback(response);
    },
    sent: (event: string) =>
      socket.emitted.filter(item => item.event === event),
    fire,
  };

  return socket;
};

export type IoSocket = ReturnType<typeof createIoSocket>;

/** Окружение транспорта: socket.io, активность приложения, сеть, токен. */
export const createEnvironment = (config?: Partial<ISocketTransportConfig>) => {
  const sockets: IoSocket[] = [];
  const appListeners = new Set<(isActive: boolean) => void>();
  const onlineListeners = new Set<() => void>();
  const tokenListeners = new Set<(token: string) => void>();
  let token = "stale";

  const appState: IAppStateService = {
    isActive: true,
    onChange: callback => {
      appListeners.add(callback);

      return () => appListeners.delete(callback);
    },
  };
  const network: INetworkStatusService = {
    isOnline: true,
    onOnline: callback => {
      onlineListeners.add(callback);

      return () => onlineListeners.delete(callback);
    },
    onOffline: () => () => undefined,
  };
  const provider = {
    get accessToken() {
      return token;
    },
    ensureFreshToken: testRuntime.fn(async () => {
      token = "fresh";
    }),
    refreshToken: testRuntime.fn(async () => {
      token = "refreshed";
      tokenListeners.forEach(listener => listener(token));
    }),
    onTokenChange: (callback: (next: string) => void) => {
      tokenListeners.add(callback);

      return () => tokenListeners.delete(callback);
    },
  } satisfies ITokenProvider;
  const factory: ISocketFactory = {
    create: ({ auth }) => {
      const socket = createIoSocket(auth);

      sockets.push(socket);

      // Фейк повторяет используемую часть клиента socket.io.
      return socket as unknown as AppSocket;
    },
  };
  const transport = new SocketTransport(
    factory,
    appState,
    network,
    createSocketProtocol({ url: "" }),
    config,
    provider,
  );

  return {
    transport,
    provider,
    sockets,
    /** Текущий socket.io-клиент. */
    get io(): IoSocket {
      return sockets[sockets.length - 1];
    },
    setAppActive: (isActive: boolean) => {
      (appState as { isActive: boolean }).isActive = isActive;
      appListeners.forEach(listener => listener(isActive));
    },
    goOnline: () => onlineListeners.forEach(listener => listener()),
    changeToken: (next: string) => {
      token = next;
      tokenListeners.forEach(listener => listener(next));
    },
  };
};

/** Выполнить запланированные микрозадачи и таймеры на `ms`. */
export const tick = (ms = 0): Promise<void> =>
  testRuntime.advanceTimersByTimeAsync(ms);
