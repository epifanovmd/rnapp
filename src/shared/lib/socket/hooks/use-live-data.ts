import { useLatestRef } from "@shared/lib/hooks";
import { useEffect } from "react";

import {
  type ILiveTarget,
  type LiveHandler,
  refreshLoaded,
} from "../live-data";
import { subscribeSocketRoom } from "../rooms";
import { ISocketTransport } from "../transport";

/** Серверная комната: `type` (id `"all"`) или `{ type, id }`. */
export type LiveRoom = string | { type: string; id: string };

export interface IUseLiveDataOptions<TTarget> {
  /** Комната событий; без неё — события, которые приходят без комнаты. */
  room?: LiveRoom;
  /** `false` — без комнаты и подписок (например, нет права на просмотр). */
  enabled?: boolean;
  /** Действие на каждое событие: `liveUpdate`, `liveReplace`, `liveRefresh`… */
  on: Record<string, LiveHandler<TTarget, never>>;
}

const toRoom = (room: LiveRoom) =>
  typeof room === "string" ? { type: room, id: "all" } : room;

/** `run` после переподключения; первое подключение — не повод. */
const onReconnect = (socket: ISocketTransport, run: () => void) => {
  let wasConnected = socket.state.status === "connected";

  return socket.onConnect(() => {
    if (wasConnected) run();
    wasConnected = true;
  });
};

/**
 * Данные (список или объект), которые поддерживают события сервера, на время
 * жизни компонента: вход в комнату и действия на события. После
 * переподключения данные перечитываются — события за время обрыва потеряны.
 * Действия и цель — последнего рендера; переподписка — при смене набора
 * событий, комнаты или `enabled`.
 */
export const useLiveData = <TTarget extends ILiveTarget>(
  target: TTarget,
  { room, enabled = true, on }: IUseLiveDataOptions<NoInfer<TTarget>>,
): void => {
  const socket = ISocketTransport.useInstance();
  const latest = useLatestRef({ target, on });
  const events = Object.keys(on).sort().join("\n");
  const where = room === undefined ? null : toRoom(room);
  const roomType = where?.type;
  const roomId = where?.id;

  useEffect(() => {
    if (!enabled) return;

    const refresh = () => refreshLoaded(latest.current.target);
    const unsubscribers = events
      .split("\n")
      .filter(Boolean)
      .map(event =>
        socket.on<[unknown]>(event, payload => {
          const { target: current, on: handlers } = latest.current;

          // Данные события транспорт не типизирует: тип задаёт действие события.
          handlers[event]?.(current, payload as never);
        }),
      );
    const leave =
      roomType === undefined || roomId === undefined
        ? onReconnect(socket, refresh)
        : subscribeSocketRoom(socket, roomType, roomId, refresh);

    return () => {
      unsubscribers.forEach(unsubscribe => unsubscribe());
      leave();
    };
  }, [socket, enabled, events, roomType, roomId, latest]);
};
