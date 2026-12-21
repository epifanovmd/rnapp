import { injectable } from "inversify";
import { connect } from "socket.io-client";

import { ISocketProtocol } from "../contract";
import { type AppSocket } from "./socket.transport.types";
import {
  type ISocketFactory,
  type ISocketFactoryOptions,
} from "./socket-factory";

/**
 * socket.io-клиент приложения. Сетевые обрывы переподключает сам клиент — с
 * нарастающей задержкой и случайным разбросом, чтобы после перезапуска
 * сервера клиенты не приходили одновременно.
 */
@injectable()
export class SocketIoFactory implements ISocketFactory {
  constructor(@ISocketProtocol() private _protocol: ISocketProtocol) {}
  create({ auth }: ISocketFactoryOptions): AppSocket {
    return connect(this._protocol.url, {
      withCredentials: true,
      autoConnect: false,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 10_000,
      randomizationFactor: 0.5,
      transports: ["websocket"],
      timeout: 10_000,
      auth,
    });
  }
}
