import { createFakeSocket } from "@shared/lib/socket/testing";

import { UserSocketService } from "../../api/user-socket";
import { UserRealtime } from "../realtime";

// Декоратор DI из бареля — без нативных модулей RN.
jest.mock("@shared/lib/socket", () => ({
  ISocketTransport: () => () => undefined,
}));

const setup = () => {
  let handlers: Record<string, (data: unknown) => void> = {};
  const socket = {
    subscribe: (h: typeof handlers) => {
      handlers = h;

      return () => {};
    },
  };
  const userStore = {
    user: { id: "u1" },
    refresh: jest.fn().mockResolvedValue({ data: null, error: null }),
    patchProfile: jest.fn(),
  };

  new UserRealtime(
    socket as never,
    userStore as never,
    {} as never,
  ).initialize();

  return { handlers, userStore };
};

/** Дождаться ответа на вход в профиль и перечитывания. */
const flush = () => new Promise(resolve => setTimeout(resolve, 0));

describe("UserRealtime", () => {
  it("свой profile:updated (публичный профиль, без avatar) — перечитать пользователя, аватар с другого устройства", () => {
    const { handlers, userStore } = setup();

    handlers.onProfileUpdated({ userId: "u1", avatarUrl: "https://x/a.webp" });

    expect(userStore.refresh).toHaveBeenCalledTimes(1);
    expect(userStore.patchProfile).not.toHaveBeenCalled();
  });

  it("чужой profile:updated игнорируется", () => {
    const { handlers, userStore } = setup();

    handlers.onProfileUpdated({ userId: "u2", avatarUrl: null });

    expect(userStore.refresh).not.toHaveBeenCalled();
  });
});

describe("UserRealtime — переподключение", () => {
  const create = (status: "connected" | "connecting") => {
    const socket = createFakeSocket();

    Object.assign(socket, { state: { status, error: null } });

    const userStore = {
      user: { id: "u1" },
      refresh: jest.fn().mockResolvedValue({ data: null, error: null }),
    };
    const dispose = new UserRealtime(
      new UserSocketService(socket),
      userStore as never,
      { sessionsHolder: { isIdle: true } } as never,
    ).initialize();

    return { socket, userStore, dispose };
  };

  it("после обрыва (в том числе фона) пользователь перечитывается: права и профиль за обрыв не теряются", async () => {
    const { socket, userStore } = create("connected");

    socket.reconnect();
    await flush();

    expect(userStore.refresh).toHaveBeenCalledTimes(1);
  });

  it("подключение после подписки, в том числе первое, — перечитать после подтверждения профиля", async () => {
    const { socket, userStore } = create("connecting");

    socket.reconnect();
    await flush();
    expect(userStore.refresh).toHaveBeenCalledTimes(1);

    socket.emit = (event, ...args) => {
      socket.emitted.push({ event, args });
    };
    socket.reconnect();
    await flush();
    expect(userStore.refresh).toHaveBeenCalledTimes(1);
  });

  it("вход в профиль без ответа повторяется; при отказе перечитываем права", async () => {
    jest.useFakeTimers();

    const { socket, userStore } = create("connecting");
    let attempts = 0;

    socket.emit = (event, ...args) => {
      socket.emitted.push({ event, args });
      const ack = args.at(-1);

      attempts++;
      // Сервер ещё не слушает событие — первая попытка без ответа.
      if (attempts > 1 && typeof ack === "function") ack({ ok: true });
    };
    socket.reconnect();
    await jest.advanceTimersByTimeAsync(2_000);
    expect(attempts).toBe(2);
    expect(userStore.refresh).toHaveBeenCalledTimes(1);

    socket.emit = (event, ...args) => {
      socket.emitted.push({ event, args });
      const ack = args.at(-1);

      if (typeof ack === "function") ack({ ok: false });
    };
    socket.reconnect();
    await jest.advanceTimersByTimeAsync(0);
    expect(userStore.refresh).toHaveBeenCalledTimes(2);

    jest.useRealTimers();
  });

  it("после dispose переподключение не трогает стор", () => {
    const { socket, userStore, dispose } = create("connected");

    dispose();
    socket.reconnect();

    expect(userStore.refresh).not.toHaveBeenCalled();
  });
});
