import type { IMainApi } from "@shared/api";
import type { AuditEventDto } from "@shared/api/gen/main/model";
import { createFakeSocket } from "@shared/lib/socket/testing";

import { AuditRealtime } from "../realtime";
import { AuditStore } from "../store";

// Декоратор DI из бареля — без нативных модулей RN.
jest.mock("@shared/lib/socket", () => ({
  ISocketTransport: () => () => undefined,
}));

const setup = (isLoaded: boolean, status: "connected" | "connecting") => {
  const socket = createFakeSocket();

  Object.assign(socket, { state: { status, error: null } });

  const store = {
    eventsHolder: { isIdle: !isLoaded },
    refresh: jest.fn(async () => undefined),
    prepend: jest.fn(),
  };
  const dispose = new AuditRealtime(socket, store as never).initialize();

  return { socket, store, dispose };
};

describe("AuditRealtime — переподключение", () => {
  it("после обрыва (в том числе фона) лента перечитывается: события за обрыв не теряются", () => {
    const { socket, store } = setup(true, "connected");

    socket.reconnect();

    expect(store.refresh).toHaveBeenCalledTimes(1);
  });

  it("лента не загружена — без запроса; загруженная — и при первом подключении", () => {
    const idle = setup(false, "connected");
    const first = setup(true, "connecting");

    idle.socket.reconnect();
    first.socket.reconnect();

    expect(idle.store.refresh).not.toHaveBeenCalled();
    // События до подключения не доставлены — загруженную ленту перечитать.
    expect(first.store.refresh).toHaveBeenCalledTimes(1);
  });

  it("после dispose ни события, ни переподключение не трогают стор", () => {
    const { socket, store, dispose } = setup(true, "connected");

    dispose();
    socket.reconnect();
    socket.fire("audit:created", { id: "e1" });

    expect(store.refresh).not.toHaveBeenCalled();
    expect(store.prepend).not.toHaveBeenCalled();
  });
});

describe("AuditRealtime — фоновое обновление", () => {
  it("событие и переподключение во время обновления ленты не теряются", async () => {
    let count = 0;
    let resolveRefresh: () => void = () => {};
    const socket = createFakeSocket();
    const store = new AuditStore({
      getMyAudit: () => {
        count++;
        const response = {
          data: {
            items: [{ id: String(count) } as AuditEventDto],
            nextCursor: null,
          },
        };

        return count === 2
          ? new Promise(resolve => {
              resolveRefresh = () => resolve(response);
            })
          : Promise.resolve(response);
      },
    } as unknown as IMainApi);
    const dispose = new AuditRealtime(socket, store).initialize();

    await store.load();
    const refreshing = store.refresh();

    socket.fire("audit:created", { id: "event" });
    socket.reconnect();
    resolveRefresh();
    await refreshing;
    await new Promise(resolve => setTimeout(resolve, 0));

    // Переподключение во время обновления — ещё один запрос, событие — в ленте.
    expect(count).toBe(3);
    expect(store.events.map(event => event.id)).toEqual(["event", "3"]);
    dispose();
  });
});
