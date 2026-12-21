import { IAppStateService } from "@shared/lib/app-state";
import { INetworkStatusService } from "@shared/lib/network";
import { injectable } from "inversify";

import { ISocketProtocol, ITokenProvider } from "../contract";
import { probeConnection } from "./connection-probe";
import { EmitQueue } from "./emit-queue";
import { PersistentListeners } from "./persistent-listeners";
import { ReconnectScheduler } from "./reconnect-scheduler";
import {
  type AppSocket,
  type IEmitWithAckOptions,
  ISocketTransport,
  type SocketStatusListener,
  type SocketTransportState,
} from "./socket.transport.types";
import { SocketAuth } from "./socket-auth";
import { ISocketFactory } from "./socket-factory";
import {
  DEFAULT_SOCKET_TRANSPORT_CONFIG,
  ISocketTransportConfig,
} from "./socket-transport.config";

const noop = () => {};

interface IPendingConnect {
  promise: Promise<void>;
  reject: (err: Error) => void;
}

/**
 * Одно долгоживущее соединение socket.io.
 *
 * - Сетевые обрывы переподключает сам socket.io. Когда он сдаётся — сервер
 *   отказал в подключении или разорвал его (`socket.active === false`), —
 *   транспорт обновляет токен и повторяет с нарастающей задержкой.
 * - Возвращение приложения и появление сети: сдавшийся сокет поднимается
 *   сразу, ожидающий следующей попытки — тоже, а «живой» проверяется пингом:
 *   после сна соединение может оказаться мёртвым.
 * - С `backgroundSuspendMs` сокет в фоне отключается и подключается по
 *   возвращении; подписчики и комнаты сохраняются.
 * - Подписки `on`/`onConnect` переживают пересоздание сокета; обработчики
 *   подключения подписчиков выполняются, когда статус уже `connected`.
 */
@injectable()
export class SocketTransport implements ISocketTransport {
  /** Номер соединения: колбэки прежнего после разрыва не применяются. */
  private _connection = 0;
  /** Отмена ожидающих ack: разрыв отклоняет их сразу, не дожидаясь таймаута. */
  private _acks = new Set<() => void>();
  /** Подписки, вход в которые сервер не подтвердил: данные могут устареть. */
  private _failedSubscriptions = new Set<string>();
  private _socket: AppSocket | null = null;
  private _isManualDisconnect = false;
  /** Отключён в фоне: не переподключаться до возвращения приложения. */
  private _isSuspended = false;
  /** Сокет, который сейчас проверяется пингом. */
  private _probing: AppSocket | null = null;
  /** Идёт попытка подключения (handshake): её не перезапускать. */
  private _isAttempting = false;
  /** Когда соединение установлено: только что подключённое не проверяется. */
  private _connectedAt = 0;
  private _pending: IPendingConnect | null = null;
  private _suspendTimer: ReturnType<typeof setTimeout> | null = null;

  private _statusListeners = new Set<SocketStatusListener>();
  private _persistentListeners = new PersistentListeners();
  private _emitQueue = new EmitQueue();
  private _reconnect = new ReconnectScheduler();
  private _state: SocketTransportState = { status: "idle", error: null };
  private _initializeDisposers: (() => void) | null = null;

  private readonly _auth: SocketAuth;
  private readonly _config: ISocketTransportConfig;

  /**
   * Провайдер токена необязателен: без него соединение гостевое — сервер
   * такие принимает. Конфиг — частичный, остальное по умолчанию.
   */
  constructor(
    @ISocketFactory() private _factory: ISocketFactory,
    @IAppStateService() private _appState: IAppStateService,
    @INetworkStatusService() private _network: INetworkStatusService,
    @ISocketProtocol() readonly protocol: ISocketProtocol,
    @ISocketTransportConfig({ optional: true })
    config?: Partial<ISocketTransportConfig>,
    @ITokenProvider({ optional: true }) private _tokenProvider?: ITokenProvider,
  ) {
    this._config = { ...DEFAULT_SOCKET_TRANSPORT_CONFIG, ...config };
    this._auth = new SocketAuth(
      {
        isConnected: () => this._socket?.connected ?? false,
        emitWithAck: (event, data) => this.emitWithAck(event, data),
        restart: () => this._restart(),
      },
      protocol,
      _tokenProvider,
    );
  }

  get state(): SocketTransportState {
    return this._state;
  }

  setSubscriptionFailure(key: string, failed: boolean) {
    if (failed) this._failedSubscriptions.add(key);
    else this._failedSubscriptions.delete(key);

    const degraded = this._failedSubscriptions.size > 0;

    if (degraded !== !!this._state.degraded) this._setState({ degraded });
  }

  initialize(): () => void {
    if (this._initializeDisposers) return this._initializeDisposers;

    const owner = this._tokenProvider?.sessionSignal;
    const disposeToken = this._auth.watch();
    const disposeAppActive = this._appState.onChange(this._onAppActiveChange);
    const disposeNetworkOnline = this._network.onOnline(this._onWake);

    this.connect().catch(noop);

    const disposers = () => {
      if (this._initializeDisposers !== disposers) return;
      owner?.removeEventListener("abort", disposers);
      disposeToken();
      disposeAppActive();
      disposeNetworkOnline();
      this.disconnect();
      this._initializeDisposers = null;
    };

    this._initializeDisposers = disposers;
    owner?.addEventListener("abort", disposers, { once: true });

    return disposers;
  }

  connect(): Promise<void> {
    if (this._socket?.connected) return Promise.resolve();
    if (this._pending) return this._pending.promise;

    this._isManualDisconnect = false;
    this._isSuspended = false;

    const socket = this._socket ?? this._createSocket();
    const pending = {} as IPendingConnect;

    pending.promise = new Promise<void>((resolve, reject) => {
      const settle = () => {
        socket.off("connect", onConnect);
        socket.off("connect_error", onError);
        if (this._pending === pending) this._pending = null;
      };
      const onConnect = () => {
        settle();
        resolve();
      };
      const onError = (err: Error) => {
        settle();
        reject(err);
      };

      pending.reject = onError;
      socket.once("connect", onConnect);
      socket.once("connect_error", onError);
    });

    this._pending = pending;

    if (!socket.active) {
      this._isAttempting = true;
      this._setState({ status: "connecting", error: null });
      socket.connect();
    }

    return pending.promise;
  }

  /** Подписки `on`/`onConnect` сохраняются до отписки владельцем и переходят на следующий сокет. */
  disconnect(): void {
    this._isManualDisconnect = true;
    this._isAttempting = false;
    this._cancelSuspend();
    this._reconnect.reset();
    this._emitQueue.clear();
    this._failedSubscriptions.clear();
    this._setState({ degraded: false });
    this._pending?.reject(new Error("Socket disconnected"));
    this._invalidate();
    this._teardown();
    this._setState({ status: "disconnected", error: null });
  }

  on<TArgs extends any[]>(
    event: string,
    handler: (...args: TArgs) => void,
  ): () => void {
    const removeFromStore = this._persistentListeners.add(event, handler);

    this._socket?.on(event, handler);

    return () => {
      removeFromStore();
      this._socket?.off(event, handler);
    };
  }

  emit<TArgs extends any[]>(event: string, ...args: TArgs): void {
    const send = (socket: AppSocket) => socket.emit(event, ...args);

    if (this._socket?.connected) send(this._socket);
    else this._emitQueue.enqueue(send);
  }

  emitWithAck<TResponse = unknown>(
    event: string,
    data?: unknown,
    { timeoutMs = this._config.ackTimeoutMs }: IEmitWithAckOptions = {},
  ): Promise<TResponse> {
    const socket = this._socket;

    if (!socket?.connected) {
      return Promise.reject(new Error(`[Socket] '${event}': no connection`));
    }

    return new Promise<TResponse>((resolve, reject) => {
      const cancel = () => {
        clearTimeout(timer);
        this._acks.delete(cancel);
        reject(new Error(`[Socket] '${event}': disconnected`));
      };
      const timer = setTimeout(() => {
        this._acks.delete(cancel);
        reject(new Error(`[Socket] '${event}': ack timeout`));
      }, timeoutMs);

      this._acks.add(cancel);

      const ack = (response: TResponse) => {
        clearTimeout(timer);
        this._acks.delete(cancel);
        resolve(response);
      };

      // `undefined` socket.io передал бы как `null`: событие без данных — без аргумента.
      if (data === undefined) socket.emit(event, ack);
      else socket.emit(event, data, ack);
    });
  }

  onConnect(handler: () => void): () => void {
    return this.on("connect", handler);
  }

  onDisconnect(handler: (reason: string) => void): () => void {
    return this.on("disconnect", handler);
  }

  onStatusChange(listener: SocketStatusListener): () => void {
    this._statusListeners.add(listener);

    return () => this._statusListeners.delete(listener);
  }

  private _createSocket(): AppSocket {
    const socket = this._factory.create({ auth: this._auth.provideAuth });

    this._socket = socket;
    // Свои обработчики — первыми: подписчики видят статус `connected`.
    socket.io.on("reconnect_attempt", this._onAttemptStart);
    socket.on("connect", this._onConnect);
    socket.on("connect_error", this._onConnectError);
    socket.on("disconnect", this._onDisconnect);
    socket.on(this.protocol.expired, this._auth.onExpired);
    this._persistentListeners.bindTo(socket);

    return socket;
  }

  /** Соединение закончилось: его ack, проба и обновление токена недействительны. */
  private _invalidate(): void {
    this._connection++;
    this._auth.reset();
    this._probing = null;
    this._acks.forEach(cancel => cancel());
    this._acks.clear();
  }

  private _teardown(): void {
    if (this._socket) {
      this._socket.io.off("reconnect_attempt", this._onAttemptStart);
      this._socket.removeAllListeners();
      this._socket.disconnect();
      this._socket = null;
    }
  }

  private _setState(partial: Partial<SocketTransportState>): void {
    this._state = { ...this._state, ...partial };
    this._statusListeners.forEach(listener => listener(this._state));
  }

  /** socket.io отказался от сокета: сервер не принял подключение или разорвал его. */
  private _hasGivenUp(): boolean {
    if (this._isManualDisconnect || this._isSuspended || !this._socket) {
      return false;
    }

    return !this._socket.connected && !this._socket.active;
  }

  /** Сокет без попыток подключения: отказавшийся или отключённый в фоне. */
  private _isAbandoned(): boolean {
    if (this._isManualDisconnect || !this._socket) return false;

    return this._isSuspended || this._hasGivenUp();
  }

  private _onAppActiveChange = (isActive: boolean): void => {
    if (isActive) {
      this._cancelSuspend();
      this._onWake();
    } else {
      this._scheduleSuspend();
    }
  };

  /**
   * Приложение вернулось или сеть появилась: поднять сокет сразу, без
   * ожидания задержки; «живой» — проверить пингом.
   */
  private _onWake = (): void => {
    const socket = this._socket;

    if (this._isManualDisconnect || !socket) return;
    // В фоне с отключением сокет поднимется по возвращении приложения.
    if (!this._appState.isActive && this._config.backgroundSuspendMs !== null) {
      return;
    }

    if (socket.connected) {
      this._probe(socket);

      return;
    }

    // Попытка уже идёт — не обрывать её повторным событием (вкладка + сеть).
    if (this._isAttempting) return;

    this._reconnect.reset();
    if (this._isAbandoned()) this.connect().catch(noop);
    else this._restart();
  };

  /**
   * Соединение считается живым: ответа на пинг нет — переподключиться. Только
   * что подключённое не проверяется: сервер слушает `ping` не сразу после
   * подключения, а мёртвым оно стать ещё не успело.
   */
  private _probe(socket: AppSocket): void {
    if (this._probing === socket) return;
    if (Date.now() - this._connectedAt < this._config.probeGraceMs) return;

    this._probing = socket;
    const version = this._connection;

    probeConnection(socket, this._config.probeTimeoutMs, this.protocol).then(
      isAlive => {
        if (version !== this._connection) return;
        if (this._probing === socket) this._probing = null;
        if (!isAlive && socket === this._socket) this._restart();
      },
    );
  }

  /**
   * Новая попытка подключения тем же сокетом — сразу: соединение мертво,
   * сервер не принял токен или socket.io ждёт следующей попытки.
   */
  private _restart(): void {
    const socket = this._socket;

    if (!socket || this._isManualDisconnect) return;

    this._pending?.reject(new Error("Socket restarted"));
    socket.disconnect();
    this.connect().catch(noop);
  }

  private _scheduleSuspend(): void {
    const delay = this._config.backgroundSuspendMs;

    if (delay === null) return;

    this._cancelSuspend();
    this._suspendTimer = setTimeout(() => {
      this._suspendTimer = null;
      this._suspend();
    }, delay);
  }

  private _cancelSuspend(): void {
    if (this._suspendTimer !== null) clearTimeout(this._suspendTimer);
    this._suspendTimer = null;
  }

  /**
   * Отключение в фоне. Подписчики и сокет сохраняются: по возвращении
   * `_onWake` подключит его, комнаты войдут заново и перечитают пропущенное.
   */
  private _suspend(): void {
    if (this._isManualDisconnect || !this._socket) return;

    this._isSuspended = true;
    this._isAttempting = false;
    this._reconnect.reset();
    // Незавершённое подключение больше не завершится: по возвращении — новое.
    this._pending?.reject(new Error("Socket suspended"));
    this._socket.disconnect();
    this._setState({ status: "disconnected", error: null });
  }

  /** socket.io сдался: обновить токен и повторить с задержкой. */
  private _scheduleReconnect(): void {
    const version = this._connection;

    this._reconnect.schedule(() => {
      if (!this._hasGivenUp()) return;

      // Пока обновлялся токен, сокет могли отключить в фоне — тогда не подключать.
      (this.protocol.shouldRefresh(this._state.error)
        ? this._auth.refresh()
        : Promise.resolve()
      ).then(() => {
        if (version !== this._connection) return;
        if (this._hasGivenUp()) this.connect().catch(noop);
      });
    });
  }

  private _onAttemptStart = (): void => {
    this._isAttempting = true;
  };

  private _onConnect = (): void => {
    this._isAttempting = false;
    this._connectedAt = Date.now();
    this._reconnect.reset();
    this._setState({ status: "connected", error: null });
    if (this._socket) this._emitQueue.flush(this._socket);
  };

  private _onDisconnect = (): void => {
    this._invalidate();
    if (this._isManualDisconnect || this._isSuspended) return;

    this._setState({ status: "connecting" });

    if (!this._socket?.active) this._scheduleReconnect();
  };

  private _onConnectError = (err: Error): void => {
    this._isAttempting = false;
    if (this._isManualDisconnect) return;

    this._setState({ status: "error", error: err });

    if (!this._socket?.active) this._scheduleReconnect();
  };
}
