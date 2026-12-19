import { createInjectDecorator } from "@shared/lib/di";

import { type AppSocket } from "./socket.transport.types";

/** Данные handshake: socket.io запрашивает их перед каждой попыткой подключения. */
export type SocketAuthProvider = (cb: (data: object) => void) => void;

export interface ISocketFactoryOptions {
  auth: SocketAuthProvider;
}

/**
 * Создание socket.io-клиента (`autoConnect: false`): адрес и параметры
 * клиента — у реализации, транспорт ими не управляет. Тесты подменяют фабрику
 * без мока модуля `socket.io-client`.
 */
export interface ISocketFactory {
  create(options: ISocketFactoryOptions): AppSocket;
}

export const ISocketFactory =
  createInjectDecorator<ISocketFactory>("ISocketFactory");
