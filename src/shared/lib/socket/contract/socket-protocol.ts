import { createInjectDecorator } from "@shared/lib/di";

/** Протокол сокета бэкенда: адрес, авторизация, проверка живости и комнаты. Транспорт от него не зависит. */
export interface ISocketProtocol {
  url: string;
  /** Данные handshake для токена (пустой — без авторизации). */
  handshake(token: string): object;
  /** Тело события обновления токена на живом соединении. */
  refreshPayload(token: string): unknown;
  /** Ответ сервера — подтверждение (вход в комнату, обновление токена). */
  accepted(response: unknown): boolean;
  /** Ошибка подключения требует обновить токен перед повтором. */
  shouldRefresh(error: Error | null): boolean;
  /** Сервер сообщает об истечении токена. */
  expired: string;
  /** Обновление токена без переподключения. */
  refresh: string;
  ping: string;
  pong: string;
  roomPayload(type: string, id: string): unknown;
  /** Событие относится к комнате `type`/`id`. */
  matchesRoom(value: unknown, type: string, id: string): boolean;
  join: string;
  leave: string;
  /** Сервер отозвал доступ к комнате. */
  revoked: string;
}
export const ISocketProtocol =
  createInjectDecorator<ISocketProtocol>("ISocketProtocol");

/** Ответ вида `{ ok: true }`. */
const isOk = (value: unknown): boolean =>
  typeof value === "object" &&
  value !== null &&
  "ok" in value &&
  value.ok === true;

/** Комната вида `{ type, id }`. */
const isRoom = (value: unknown, type: string, id: string): boolean =>
  typeof value === "object" &&
  value !== null &&
  "type" in value &&
  value.type === type &&
  "id" in value &&
  value.id === id;

/**
 * Протокол с типовыми событиями (`auth:*`, `ping`/`pong`, `room:*`), токеном в
 * handshake и ответами `{ ok }`. Бэкенд задаёт адрес и переопределяет отличия.
 */
export const createSocketProtocol = (
  overrides: Pick<ISocketProtocol, "url"> & Partial<ISocketProtocol>,
): ISocketProtocol => ({
  handshake: token => (token ? { token } : {}),
  refreshPayload: accessToken => ({ accessToken }),
  accepted: isOk,
  shouldRefresh: () => true,
  expired: "auth:expired",
  refresh: "auth:refresh",
  ping: "ping",
  pong: "pong",
  roomPayload: (type, id) => ({ type, id }),
  matchesRoom: isRoom,
  join: "room:subscribe",
  leave: "room:unsubscribe",
  revoked: "room:revoked",
  ...overrides,
});
