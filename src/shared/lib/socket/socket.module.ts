import { ContainerModule } from "inversify";

import { SocketTransport } from "./transport/socket.transport";
import { ISocketTransport } from "./transport/socket.transport.types";
import { ISocketFactory } from "./transport/socket-factory";
import { SocketIoFactory } from "./transport/socket-io.factory";
import { ISocketTransportConfig } from "./transport/socket-transport.config";

/** Через сколько в фоне отключать сокет: live-события в фоне не нужны и тратят батарею. */
const BACKGROUND_SUSPEND_MS = 30_000;

export const socketModule = new ContainerModule(({ bind }) => {
  bind(ISocketTransportConfig.Tid).toConstantValue({
    backgroundSuspendMs: BACKGROUND_SUSPEND_MS,
  });
  bind(ISocketFactory.Tid).to(SocketIoFactory).inSingletonScope();
  bind(ISocketTransport.Tid).to(SocketTransport).inSingletonScope();
});
