import { subscribeSocketRoom } from "../rooms";
import { createFakeSocket } from "../testing";

describe("subscribeSocketRoom", () => {
  it("после переподключения — снова вход в комнату и onResync; после отписки — нет", () => {
    const socket = createFakeSocket();
    const onResync = jest.fn();
    const unsubscribe = subscribeSocketRoom(
      socket,
      "projects",
      "all",
      onResync,
    );

    expect(onResync).not.toHaveBeenCalled();

    socket.reconnect();
    expect(
      socket.emitted.filter(e => e.event === "room:subscribe"),
    ).toHaveLength(2);
    expect(onResync).toHaveBeenCalledTimes(1);

    unsubscribe();
    socket.reconnect();
    expect(onResync).toHaveBeenCalledTimes(1);
    expect(socket.emitted.at(-1)?.event).toBe("room:unsubscribe");
    expect(socket.emitted.at(-1)?.args[0]).toEqual({
      type: "projects",
      id: "all",
    });
  });

  it("нет прав на комнату — не переподписывается и не перечитывает", () => {
    const socket = createFakeSocket();
    const onResync = jest.fn();

    socket.emit = (event, ...args) => {
      socket.emitted.push({ event, args });
      const ack = args.at(-1);

      if (typeof ack === "function") ack({ ok: false });
    };
    subscribeSocketRoom(socket, "tasks", "all", onResync);
    socket.reconnect();

    expect(onResync).not.toHaveBeenCalled();
    expect(
      socket.emitted.filter(e => e.event === "room:subscribe"),
    ).toHaveLength(1);
  });

  it("сервер отозвал комнату — без повторного входа и перечитывания", () => {
    const socket = createFakeSocket();
    const onResync = jest.fn();

    subscribeSocketRoom(socket, "tasks", "all", onResync);
    subscribeSocketRoom(socket, "projects", "all");
    socket.fire("room:revoked", { type: "tasks", id: "all" });
    socket.reconnect();

    expect(onResync).not.toHaveBeenCalled();
    expect(
      socket.emitted
        .filter(e => e.event === "room:subscribe")
        .map(e => (e.args[0] as { type: string }).type),
    ).toEqual(["tasks", "projects", "projects"]);
  });

  it("подписка до подключения — один вход после connect и перечитывание после подтверждения", () => {
    const socket = createFakeSocket();
    const onResync = jest.fn();

    (socket as { state: unknown }).state = {
      status: "connecting",
      error: null,
    };
    subscribeSocketRoom(socket, "tasks", "all", onResync);
    expect(socket.emitted).toHaveLength(0);

    (socket as { state: unknown }).state = {
      status: "connected",
      error: null,
    };
    socket.reconnect();

    expect(
      socket.emitted.filter(e => e.event === "room:subscribe"),
    ).toHaveLength(1);
    expect(onResync).toHaveBeenCalledTimes(1);
  });

  it("перечитывание — только после подтверждения входа", () => {
    const socket = createFakeSocket();
    const onResync = jest.fn();
    const acks: Array<(ack: { ok: boolean }) => void> = [];

    socket.emit = (event, ...args) => {
      socket.emitted.push({ event, args });
      const ack = args.at(-1);

      if (typeof ack === "function") acks.push(value => ack(value));
    };
    subscribeSocketRoom(socket, "tasks", "all", onResync);
    socket.reconnect();
    expect(onResync).not.toHaveBeenCalled();

    acks.at(-1)?.({ ok: true });
    expect(onResync).toHaveBeenCalledTimes(1);
  });

  it("общая комната двух подписчиков — один вход, выход только после последней отписки", () => {
    const socket = createFakeSocket();
    const first = jest.fn();
    const second = jest.fn();
    const unsubscribeFirst = subscribeSocketRoom(socket, "users", "all", first);
    const unsubscribeSecond = subscribeSocketRoom(
      socket,
      "users",
      "all",
      second,
    );
    const count = (event: string) =>
      socket.emitted.filter(e => e.event === event).length;

    expect(count("room:subscribe")).toBe(1);

    unsubscribeFirst();
    unsubscribeFirst();
    expect(count("room:unsubscribe")).toBe(0);

    socket.reconnect();
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
    expect(count("room:subscribe")).toBe(2);

    unsubscribeSecond();
    expect(count("room:unsubscribe")).toBe(1);

    subscribeSocketRoom(socket, "users", "all");
    expect(count("room:subscribe")).toBe(3);
  });

  it("сокет не подключён — отписка не уходит в очередь отправки", () => {
    const socket = createFakeSocket();
    const unsubscribe = subscribeSocketRoom(socket, "users", "all");

    (socket as { state: unknown }).state = {
      status: "disconnected",
      error: null,
    };
    unsubscribe();

    expect(socket.emitted.map(e => e.event)).toEqual(["room:subscribe"]);
  });

  it("комната с отказом — новый подписчик пробует войти заново", () => {
    const socket = createFakeSocket();
    const send = socket.emit;
    let allowed = false;

    socket.emit = (event, ...args) => {
      if (event !== "room:subscribe") return send(event, ...args);
      socket.emitted.push({ event, args });
      const ack = args.at(-1);

      if (typeof ack === "function") ack({ ok: allowed });
    };
    subscribeSocketRoom(socket, "roles", "all");
    allowed = true;
    subscribeSocketRoom(socket, "roles", "all");
    socket.reconnect();

    expect(
      socket.emitted.filter(e => e.event === "room:subscribe"),
    ).toHaveLength(3);
  });
});

it("пропавшее подтверждение повторяется, поздний отказ не отключает комнату", () => {
  jest.useFakeTimers();
  try {
    const socket = createFakeSocket();
    const acks: Array<(response: { ok: boolean }) => void> = [];

    socket.emit = (_, ...args) => {
      const ack = args.at(-1);

      if (typeof ack === "function") acks.push(value => ack(value));
    };
    const sync = jest.fn();
    const leave = subscribeSocketRoom(socket, "users", "all", sync);

    jest.advanceTimersByTime(5000);
    expect(acks).toHaveLength(2);
    acks[1]({ ok: true });
    acks[0]({ ok: false });
    socket.reconnect();
    expect(acks).toHaveLength(3);
    expect(sync).toHaveBeenCalledTimes(1);
    leave();
    expect(jest.getTimerCount()).toBe(0);
  } finally {
    jest.useRealTimers();
  }
});
