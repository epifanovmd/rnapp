import type { ISocketTransport } from "./transport/socket.transport.types";

interface IRoomAck {
  ok: boolean;
  error?: { code: string; message: string };
}

interface IRoomPayload {
  type: string;
  id: string;
}

interface IRoomEntry {
  /** Число активных подписчиков комнаты. */
  refs: number;
  /** false — сервер отказал или отозвал комнату: повторный вход не нужен. */
  active: boolean;
  resyncListeners: Set<() => void>;
  /** Вход; `resync` — после подтверждения перечитать данные подписчиков. */
  join: (resync: boolean) => void;
  dispose: () => void;
}

const roomsBySocket = new WeakMap<ISocketTransport, Map<string, IRoomEntry>>();

/** Общее состояние комнаты `type:id`: вход, переподключение, отзыв прав. */
const createRoomEntry = (
  socket: ISocketTransport,
  type: string,
  id: string,
): IRoomEntry => {
  const entry: IRoomEntry = {
    refs: 0,
    active: true,
    resyncListeners: new Set(),
    join: resync => {
      if (!entry.active) return;

      socket.emit("room:subscribe", { type, id }, (ack: IRoomAck) => {
        // Нет прав или комната недоступна — повторять бессмысленно.
        if (!ack?.ok) {
          entry.active = false;

          return;
        }
        // Только теперь события комнаты доходят: перечитанное раньше могло их пропустить.
        if (resync) entry.resyncListeners.forEach(listener => listener());
      });
    },
    dispose: () => undefined,
  };

  // Вход по подключению — отложенный или повторный: данные подписчиков могли
  // устареть, пока сокета не было.
  const offConnect = socket.onConnect(() => entry.join(true));

  const offRevoked = socket.on<[IRoomPayload]>("room:revoked", room => {
    if (room.type === type && room.id === id) entry.active = false;
  });

  entry.dispose = () => {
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
 * входа не доставлены, данные нужно перечитать. Вход сразу при подписке
 * перечитывания не требует. Отказ сервера или `room:revoked` (права больше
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
    if (isConnected) room.join(false);
  } else if (!room.active) {
    // Отказ мог случиться до смены прав — новый подписчик входит заново.
    room.active = true;
    if (isConnected) room.join(false);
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
      socket.emit("room:unsubscribe", { type, id });
    }
  };
};
