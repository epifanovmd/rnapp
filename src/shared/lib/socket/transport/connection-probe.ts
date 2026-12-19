import { type AppSocket } from "./socket.transport.types";

/**
 * Проверка соединения, которое считается живым: `ping` и ответ `pong` за
 * `timeoutMs`. После сна вкладки или фона приложения socket.io может ещё не
 * заметить, что соединение мертво; ответа нет — `false`.
 */
export const probeConnection = (
  socket: AppSocket,
  timeoutMs: number,
): Promise<boolean> =>
  new Promise(resolve => {
    const onPong = () => {
      clearTimeout(timer);
      resolve(true);
    };
    const timer = setTimeout(() => {
      socket.off("pong", onPong);
      resolve(false);
    }, timeoutMs);

    socket.once("pong", onPong);
    socket.emit("ping", { ts: Date.now() });
  });
