import type { ISocketTransport } from "./transport/socket.transport.types";

interface IRoomEntry {
  /** Число активных подписчиков комнаты. */
  refs: number;
  /** false — сервер отказал или отозвал комнату: повторный вход не нужен. */
  active: boolean;
  resyncListeners: Set<() => void>;
  /** Вход; `resync` — после подтверждения перечитать данные подписчиков. */
  join: () => void;
  dispose: () => void;
}

/** Сколько ждать подтверждения входа в комнату. */
const JOIN_ACK_TIMEOUT_MS = 5000;
/** Повторы входа без ответа; затем подписка считается непринятой. */
const JOIN_RETRIES = 2;

const roomsBySocket = new WeakMap<ISocketTransport, Map<string, IRoomEntry>>();

/** Общее состояние комнаты `type:id`: вход, переподключение, отзыв прав. */
const createRoomEntry = (
  socket: ISocketTransport,
  type: string,
  id: string,
): IRoomEntry => {
  const subscription = `room:${type}:${id}`;
  let attempt = 0;
  let timeout: ReturnType<typeof setTimeout> | undefined;
  let retries = 0;
  const stop = () => {
    attempt++;
    clearTimeout(timeout);
  };
  const entry: IRoomEntry = {
    refs: 0,
    active: true,
    resyncListeners: new Set(),
    join: () => {
      if (!entry.active) return;

      stop();
      const current = attempt;

      timeout = setTimeout(() => {
        if (current !== attempt || socket.state.status !== "connected") return;
        if (retries++ < JOIN_RETRIES) entry.join();
        else {
          stop();
          socket.setSubscriptionFailure(subscription, true);
          entry.resyncListeners.forEach(listener => listener());
        }
      }, JOIN_ACK_TIMEOUT_MS);
      socket.emit(
        socket.protocol.join,
        socket.protocol.roomPayload(type, id),
        (ack: unknown) => {
          if (current !== attempt || !entry.active) return;
          stop();
          socket.setSubscriptionFailure(subscription, false);
          if (!socket.protocol.accepted(ack)) {
            entry.active = false;

            return;
          }
          retries = 0;
          entry.resyncListeners.forEach(listener => listener());
        },
      );
    },
    dispose: () => undefined,
  };

  // Вход по подключению — отложенный или повторный: данные подписчиков могли
  // устареть, пока сокета не было.
  const offDisconnect = socket.onDisconnect(stop);
  const offConnect = socket.onConnect(() => {
    retries = 0;
    entry.join();
  });

  const offRevoked = socket.on<[unknown]>(socket.protocol.revoked, room => {
    if (socket.protocol.matchesRoom(room, type, id)) {
      stop();
      entry.active = false;
    }
  });

  entry.dispose = () => {
    socket.setSubscriptionFailure(subscription, false);
    stop();
    offDisconnect();
    offConnect();
    offRevoked();
  };

  return entry;
};

/**
 * Подписка на серверную комнату (`room:subscribe { type, id }`) с
 * восстановлением после переподключения. Подписки на одну комнату считаются
 * по ссылкам: вход — у первого подписчика, выход (`room:unsubscribe`, только
 * при подключённом сокете) — после отписки последнего. `onResync` — после
 * подтверждения входа, отложенного до подключения или повторного: события до
 * входа не доставлены, данные нужно перечитать. При отложенном подтверждении начального входа также
 * перечитываем снимок, полученный до подписки. Отказ сервера или `room:revoked` (права больше
 * нет) — повторные входы прекращаются. Возвращает отписку.
 */
export const subscribeSocketRoom = (
  socket: ISocketTransport,
  type: string,
  id: string,
  onResync?: () => void,
): (() => void) => {
  const key = `${type}:${id}`;
  const rooms = roomsBySocket.get(socket) ?? new Map<string, IRoomEntry>();
  const isConnected = socket.state.status === "connected";

  roomsBySocket.set(socket, rooms);

  let room = rooms.get(key);

  if (!room) {
    room = createRoomEntry(socket, type, id);
    rooms.set(key, room);
    // Не подключён — войдём по connect: иначе запрос ушёл бы дважды (из
    // очереди отправки и из обработчика подключения).
    if (isConnected) room.join();
  } else if (!room.active) {
    // Отказ мог случиться до смены прав — новый подписчик входит заново.
    room.active = true;
    if (isConnected) room.join();
  }

  const entry = room;
  const listener = () => onResync?.();
  let subscribed = true;

  entry.refs++;
  entry.resyncListeners.add(listener);

  return () => {
    if (!subscribed) return;
    subscribed = false;
    entry.resyncListeners.delete(listener);
    entry.refs--;

    if (entry.refs > 0) return;

    rooms.delete(key);
    entry.dispose();
    if (socket.state.status === "connected") {
      socket.emit(socket.protocol.leave, socket.protocol.roomPayload(type, id));
    }
  };
};
