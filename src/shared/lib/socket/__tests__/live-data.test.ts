import { iocContainer } from "@shared/lib/di";
import { CollectionHolder, EntityHolder } from "@shared/lib/holders";
import { createElement } from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";

import { useLiveData } from "../hooks";
import {
  type ILiveEntity,
  type ILiveList,
  livePatch,
  livePrepend,
  liveRefresh,
  liveRemove,
  liveReplace,
  liveUpdate,
  liveUpdateOrRefresh,
  liveUpsert,
} from "../live-data";
import { createFakeSocket, type IFakeSocket } from "../testing";
import { ISocketTransport } from "../transport";

jest.mock("@react-native-community/netinfo", () => ({}));
jest.mock("socket.io-client", () => ({ connect: jest.fn() }));

/** Хук в компоненте-пробе: перерисовка с новым вызовом хука и размонтирование. */
const renderHook = (hook: () => void) => {
  const Probe = ({ run }: { run: () => void }) => {
    run();

    return null;
  };
  let renderer!: ReactTestRenderer;

  act(() => {
    renderer = create(createElement(Probe, { run: hook }));
  });

  return {
    rerender: (next: () => void) =>
      act(() => {
        renderer.update(createElement(Probe, { run: next }));
      }),
    unmount: () =>
      act(() => {
        renderer.unmount();
      }),
  };
};

interface IRow {
  id: string;
  title: string;
}

/** Список в памяти: записывает вызовы. */
const fakeList = (ids: string[] = [], isIdle = false) => {
  const calls: string[] = [];
  const list: ILiveList<IRow> = {
    isIdle,
    exists: key => ids.includes(String(key)),
    updateItem: key => calls.push(`update:${key}`),
    upsertItem: key => calls.push(`upsert:${key}`),
    removeItem: key => calls.push(`remove:${key}`),
    prependIfNotExists: key => calls.push(`prepend:${key}`),
    refresh: () => calls.push("refresh"),
  };

  return { list, calls };
};

/** Объект в памяти. */
const fakeEntity = (initial: IRow | null) => {
  let data = initial;
  const entity: ILiveEntity<IRow> = {
    isIdle: false,
    get data() {
      return data;
    },
    updateData: updater => {
      if (data !== null) data = updater(data);
    },
    refresh: () => undefined,
  };

  return entity;
};

const row = (id: string, title = id): IRow => ({ id, title });
const keyOf = (item: IRow) => item.id;

let socket: IFakeSocket;

beforeEach(() => {
  // react-test-renderer пишет в console.error о своей устарелости.
  jest.spyOn(console, "error").mockImplementation(() => undefined);
  socket = createFakeSocket();
  iocContainer.bind(ISocketTransport.Tid).toConstantValue(socket);
});

afterEach(() => {
  iocContainer.unbind(ISocketTransport.Tid);
  jest.restoreAllMocks();
});

const rooms = (event: string) =>
  socket.emitted.filter(item => item.event === event).map(item => item.args[0]);

describe("live list actions", () => {
  it("update, upsert and remove patch the list", () => {
    const { list, calls } = fakeList(["a"]);

    liveUpdate(keyOf)(list, row("a"));
    liveUpdate(keyOf)(list, row("x"));
    liveUpsert(keyOf)(list, row("b"));
    liveRemove((event: { id: string }) => event.id)(list, { id: "a" });

    expect(calls).toEqual(["update:a", "update:x", "upsert:b", "remove:a"]);
  });

  it("updateOrRefresh refreshes when the record is not shown", () => {
    const { list, calls } = fakeList(["a"]);

    liveUpdateOrRefresh(keyOf)(list, row("a"));
    liveUpdateOrRefresh(keyOf)(list, row("b"));

    expect(calls).toEqual(["update:a", "refresh"]);
  });

  it("prepend and refresh respect `when`; idle data is not refreshed", () => {
    const { list, calls } = fakeList(["a"]);

    livePrepend(keyOf, item => item.id !== "skip")(list, row("skip"));
    livePrepend(keyOf)(list, row("n"));
    liveRefresh(({ id }: { id: string }, current: ILiveList<IRow>) =>
      current.exists(id),
    )(list, { id: "zzz" });
    liveRefresh()(list, undefined);

    expect(calls).toEqual(["prepend:n", "refresh"]);

    const idle = fakeList([], true);

    liveRefresh()(idle.list, undefined);
    liveUpdateOrRefresh(keyOf)(idle.list, row("a"));
    expect(idle.calls).toEqual([]);
  });
});

describe("live entity actions", () => {
  it("replace swaps data of the same object only", () => {
    const entity = fakeEntity(row("a", "old"));

    liveReplace(keyOf)(entity, row("b", "other"));
    expect(entity.data).toEqual(row("a", "old"));

    liveReplace(keyOf)(entity, row("a", "new"));
    expect(entity.data).toEqual(row("a", "new"));
  });

  it("patch applies an event to the shown data; no data — nothing", () => {
    const entity = fakeEntity(row("a", "old"));
    const rename = livePatch((data: IRow, event: { title: string }) => ({
      ...data,
      title: event.title,
    }));

    rename(entity, { title: "renamed" });
    expect(entity.data?.title).toBe("renamed");

    const empty = fakeEntity(null);

    rename(empty, { title: "x" });
    expect(empty.data).toBeNull();
  });
});

describe("useLiveData", () => {
  it("joins the room, runs actions and refreshes after a rejoin", () => {
    const { list, calls } = fakeList(["a"]);
    const hook = renderHook(() =>
      useLiveData(list, {
        room: "roles",
        on: { "role:updated": liveUpdate(keyOf) },
      }),
    );

    expect(rooms("room:subscribe")).toEqual([{ type: "roles", id: "all" }]);

    socket.fire("role:updated", row("a"));
    socket.reconnect();
    expect(calls).toEqual(["update:a", "refresh"]);

    hook.unmount();
    socket.fire("role:updated", row("a"));
    expect(calls).toHaveLength(2);
    expect(rooms("room:unsubscribe")).toEqual([{ type: "roles", id: "all" }]);
  });

  it("keeps an object up to date by events of its room", () => {
    const entity = fakeEntity(row("u1", "Ann"));

    renderHook(() =>
      useLiveData(entity, {
        room: { type: "user", id: "u1" },
        on: { "user:updated": liveReplace(keyOf) },
      }),
    );

    socket.fire("user:updated", row("u1", "Anna"));
    expect(entity.data?.title).toBe("Anna");
    expect(rooms("room:subscribe")).toEqual([{ type: "user", id: "u1" }]);
  });

  it("an entity holder fits as a live object", () => {
    const user = new EntityHolder<IRow>();

    user.setData(row("u1", "Ann"));
    renderHook(() =>
      useLiveData(user, { on: { "user:updated": liveReplace(keyOf) } }),
    );

    socket.fire("user:updated", row("u1", "Anna"));
    expect(user.data?.title).toBe("Anna");
    expect(user.isSuccess).toBe(true);
  });

  it("a list holder fits as a live list", async () => {
    const roles = new CollectionHolder<IRow>({
      keyExtractor: keyOf,
      queryFn: async () => ({ data: [row("a"), row("b")] }),
    });

    await roles.load();
    renderHook(() =>
      useLiveData(roles, {
        on: {
          "role:updated": liveUpsert(keyOf),
          "role:deleted": liveRemove((event: { id: string }) => event.id),
        },
      }),
    );

    socket.fire("role:updated", row("a", "A2"));
    socket.fire("role:updated", row("c"));
    socket.fire("role:deleted", { id: "b" });
    expect(roles.items).toEqual([row("a", "A2"), row("c")]);
  });

  it("without a room refreshes on any connect after subscribing", () => {
    const { list, calls } = fakeList();

    socket.state.status = "connecting";
    renderHook(() => useLiveData(list, { on: {} }));

    // Подключение после подписки: события до него не доставлены.
    socket.reconnect();
    expect(calls).toEqual(["refresh"]);

    socket.reconnect();
    expect(calls).toEqual(["refresh", "refresh"]);
  });

  it("uses actions of the latest render and resubscribes on a new event set", () => {
    const { list, calls } = fakeList(["a"]);
    const hook = renderHook(() =>
      useLiveData(list, { on: { "row:updated": liveUpdate(keyOf) } }),
    );

    hook.rerender(() =>
      useLiveData(list, { on: { "row:updated": liveUpsert(keyOf) } }),
    );
    socket.fire("row:updated", row("a"));
    expect(calls).toEqual(["upsert:a"]);

    hook.rerender(() =>
      useLiveData(list, { on: { "row:deleted": liveRemove(keyOf) } }),
    );
    socket.fire("row:updated", row("a"));
    socket.fire("row:deleted", row("a"));
    expect(calls).toEqual(["upsert:a", "remove:a"]);
  });

  it("does nothing while disabled", () => {
    const { list, calls } = fakeList(["a"]);

    renderHook(() =>
      useLiveData(list, {
        room: "users",
        enabled: false,
        on: { "user:updated": liveUpdate(keyOf) },
      }),
    );

    socket.fire("user:updated", row("a"));
    socket.reconnect();
    expect(calls).toEqual([]);
    expect(rooms("room:subscribe")).toEqual([]);
  });
});
