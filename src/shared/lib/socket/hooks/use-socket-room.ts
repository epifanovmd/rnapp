import { useLatestRef } from "@shared/lib/hooks";
import { useEffect } from "react";

import { subscribeSocketRoom } from "../rooms";
import { ISocketTransport } from "../transport";

/**
 * Серверная комната `type:id` на время жизни компонента; без `id` — не
 * подписывается. `onResync` — после подтверждения входа, отложенного до
 * подключения или повторного: события до входа не доставлены, данные нужно
 * перечитать.
 */
export const useSocketRoom = (
  type: string,
  id: string | null | undefined,
  onResync?: () => void,
): void => {
  const socket = ISocketTransport.useInstance();
  const onResyncRef = useLatestRef(onResync);

  useEffect(() => {
    if (!id) return;

    return subscribeSocketRoom(socket, type, id, () => onResyncRef.current?.());
  }, [socket, type, id, onResyncRef]);
};
