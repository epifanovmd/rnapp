import { type ISocketProtocol, type ITokenProvider } from "../contract";
import { type SocketAuthProvider } from "./socket-factory";

/** Ответ сервера на `auth:refresh`. */
export interface ISocketAuthRefreshAck {
  ok: boolean;
  error?: string;
}

/** Соединение, по которому идёт авторизация: что нужно `SocketAuth` от транспорта. */
export interface IAuthChannel {
  isConnected(): boolean;
  emitWithAck<TResponse>(event: string, data: unknown): Promise<TResponse>;
  /** Переподключиться: новый handshake со свежим токеном. */
  restart(): void;
}

const noop = () => {};

/**
 * Авторизация соединения. Токен — перед каждым handshake; новый токен — по
 * живому соединению (`auth:refresh`), в том числе в ответ на `auth:expired`:
 * сервер не рвёт соединение по сроку. Отказ сервера принять токен —
 * принудительное обновление и повтор; повторный отказ — переподключение.
 * Без провайдера соединение гостевое.
 */
export class SocketAuth {
  private readonly _provider?: ITokenProvider;
  private readonly _channel: IAuthChannel;
  /** Сервер отверг токен: ждём принудительно обновлённый. */
  private _isRecovering = false;
  /** Номер соединения: ответы на обновление прежнего не применяются. */
  private _version = 0;

  constructor(
    channel: IAuthChannel,
    private readonly _protocol: ISocketProtocol,
    provider?: ITokenProvider,
  ) {
    this._channel = channel;
    this._provider = provider;
  }

  /** Соединение сменилось: незавершённые обновления токена недействительны. */
  reset() {
    this._version++;
    this._isRecovering = false;
  }

  /** Токен по соединению не принят — новый handshake с повторами транспорта. */
  private readonly _recover = () => {
    this._isRecovering = false;
    this._channel.restart();
  };

  /** Данные handshake со свежим токеном. */
  readonly provideAuth: SocketAuthProvider = cb => {
    const provider = this._provider;

    if (!provider) {
      cb({});

      return;
    }

    const version = this._version;

    provider
      .ensureFreshToken()
      .catch(noop)
      .then(() => {
        const token = provider.accessToken;

        if (version === this._version) cb(this._protocol.handshake(token));
      });
  };

  /** Новый токен провайдера уходит серверу; возвращает отписку. */
  watch(): () => void {
    return this._provider?.onTokenChange(this.sendToken) ?? noop;
  }

  /** Сервер сообщил, что срок токена соединения истекает. */
  readonly onExpired = (): void => {
    const provider = this._provider;

    if (!provider) return;

    const version = this._version;

    provider
      .ensureFreshToken()
      .catch(noop)
      .then(() => {
        if (version === this._version) this.sendToken(provider.accessToken);
      });
  };

  /** Перед новой попыткой подключения после отказа сервера. */
  refresh(): Promise<void> {
    return Promise.resolve(this._provider?.refreshToken()).catch(noop);
  }

  /** Отдать серверу токен по живому соединению. */
  readonly sendToken = (token: string): void => {
    if (!token || !this._channel.isConnected()) return;

    const version = ++this._version;

    this._channel
      .emitWithAck(this._protocol.refresh, this._protocol.refreshPayload(token))
      .then(
        ack => {
          if (version === this._version)
            this._onRefreshAck({ ok: this._protocol.accepted(ack) }, token);
        },
        () => {
          if (version === this._version && this._channel.isConnected())
            this._recover();
        },
      );
  };

  private readonly _onRefreshAck = (
    ack: ISocketAuthRefreshAck | undefined,
    rejected: string,
  ) => {
    const provider = this._provider;

    if (ack?.ok) {
      this._isRecovering = false;

      return;
    }

    if (this._isRecovering || !provider) {
      this._recover();

      return;
    }

    // Обновлённый токен уйдёт через `onTokenChange`. Не обновился или остался
    // прежним (его уже обновила другая вкладка) — новый handshake.
    this._isRecovering = true;
    const version = this._version;

    provider.refreshToken().then(
      () => {
        if (version !== this._version) return;
        if (this._isRecovering && provider.accessToken === rejected) {
          this._recover();
        }
      },
      () => {
        if (version === this._version) this._recover();
      },
    );
  };
}
