import { createEnvironment, tick } from "./io-test-utils";
import { testRuntime } from "./test-runtime";

// Транспорт тянет сервис сети, а тот — нативный модуль NetInfo.
jest.mock("@react-native-community/netinfo", () => ({}));

beforeEach(() => {
  testRuntime.useFakeTimers();
  // Разброс задержки повторов — посередине: задержки ровно 1, 2, 4… с.
  testRuntime.spyOn(Math, "random").mockReturnValue(0.5);
});

afterEach(() => {
  testRuntime.useRealTimers();
  testRuntime.restoreAllMocks();
});

describe("SocketTransport: подключение и токен", () => {
  it("handshake берёт токен после ensureFreshToken, а не устаревший", async () => {
    const env = createEnvironment();

    env.transport.initialize();

    await expect(env.io.handshake()).resolves.toEqual({ token: "fresh" });
    expect(env.provider.ensureFreshToken).toHaveBeenCalled();
  });

  it("после отказа middleware переподключается тем же сокетом со свежим токеном", async () => {
    const env = createEnvironment();

    env.transport.initialize();
    env.io.reject("Срок действия токена истёк");
    await tick(1000);

    expect(env.provider.refreshToken).toHaveBeenCalledTimes(1);
    expect(env.io.connectCalls).toBe(2);
    expect(env.sockets).toHaveLength(1);
  });

  it("сетевую ошибку оставляет встроенному переподключению", async () => {
    const env = createEnvironment();

    env.transport.initialize();
    env.io.transportError();
    await tick(30_000);

    expect(env.io.connectCalls).toBe(1);
  });

  it("после разрыва сервером обновляет токен и переподключается", async () => {
    const env = createEnvironment();

    env.transport.initialize();
    env.io.accept();
    env.io.kick();
    expect(env.transport.state.status).toBe("connecting");

    await tick(1000);

    expect(env.provider.refreshToken).toHaveBeenCalledTimes(1);
    expect(env.io.connectCalls).toBe(2);
  });

  it("повторяет с нарастающей задержкой, пока сервер отказывает; успех сбрасывает её", async () => {
    const env = createEnvironment();

    env.transport.initialize();
    env.io.reject("denied");
    await tick(1000);
    env.io.reject("denied");
    await tick(1000);
    expect(env.io.connectCalls).toBe(2);

    await tick(1000);
    expect(env.io.connectCalls).toBe(3);

    env.io.accept();
    env.io.kick();
    await tick(1000);
    expect(env.io.connectCalls).toBe(4);
  });

  it("свои обработчики подключения — первыми: подписчик видит статус connected", () => {
    const env = createEnvironment();
    const seen: string[] = [];

    env.transport.onConnect(() => seen.push(env.transport.state.status));
    env.transport.initialize();
    env.io.accept();

    expect(seen).toEqual(["connected"]);
  });

  it("disconnect останавливает повторы; connect после него — новый сокет", async () => {
    const env = createEnvironment();

    env.transport.initialize();
    env.io.reject("denied");
    env.transport.disconnect();
    await tick(30_000);
    env.setAppActive(true);
    await tick();

    expect(env.io.connectCalls).toBe(1);
    expect(env.transport.state.status).toBe("disconnected");

    const connecting = env.transport.connect();

    env.io.accept();
    await expect(connecting).resolves.toBeUndefined();
    expect(env.sockets).toHaveLength(2);
  });

  it("подписки on/onConnect переживают пересоздание сокета; отписка снимает их и с будущего", async () => {
    const env = createEnvironment();
    const onEvent = testRuntime.fn();
    const onConnect = testRuntime.fn();
    const removed = testRuntime.fn();

    env.transport.initialize();
    env.transport.on("item:updated", onEvent);
    env.transport.onConnect(onConnect);
    const off = env.transport.on("item:removed", removed);

    env.transport.disconnect();
    off();

    const connecting = env.transport.connect();

    env.io.accept();
    await connecting;
    env.io.fire("item:updated", { id: 1 });
    env.io.fire("item:removed", { id: 1 });

    expect(onConnect).toHaveBeenCalledTimes(1);
    expect(onEvent).toHaveBeenCalledWith({ id: 1 });
    expect(removed).not.toHaveBeenCalled();
  });
});

describe("SocketTransport: отправка", () => {
  it("emit без соединения — после подключения, устаревший — не уходит", async () => {
    const env = createEnvironment();

    env.transport.initialize();
    env.transport.emit("old", 1);
    await tick(31_000);
    env.transport.emit("hello", 2);
    expect(env.io.emitted).toEqual([]);

    env.io.accept();

    expect(env.io.sent("hello")).toEqual([{ event: "hello", args: [2] }]);
    expect(env.io.sent("old")).toEqual([]);
  });

  it("emitWithAck без данных — событие без аргумента (`undefined` ушёл бы как `null`)", () => {
    const env = createEnvironment();

    env.transport.initialize();
    env.io.accept();
    env.transport.emitWithAck("profile:subscribe").catch(() => undefined);

    const [sent] = env.io.sent("profile:subscribe");

    expect(sent.args).toHaveLength(1);
    expect(typeof sent.args[0]).toBe("function");
  });

  it("emitWithAck: ответ сервера, без соединения и без ответа — ошибка", async () => {
    const env = createEnvironment();

    env.transport.initialize();
    await expect(env.transport.emitWithAck("job:start", 1)).rejects.toThrow(
      "no connection",
    );

    env.io.accept();

    const answered = env.transport.emitWithAck("job:start", 1);

    env.io.ack("job:start", { ok: true });
    await expect(answered).resolves.toEqual({ ok: true });

    const silent = env.transport
      .emitWithAck("job:start", 2, { timeoutMs: 1000 })
      .catch((error: Error) => error.message);

    await tick(1000);
    await expect(silent).resolves.toContain("ack timeout");
    expect(env.io.sent("job:start")).toHaveLength(2);
  });
});

describe("SocketTransport: обновление токена по соединению", () => {
  it("новый токен уходит серверу, пока соединение живо; без соединения — нет", () => {
    const env = createEnvironment();

    env.transport.initialize();
    env.changeToken("early");
    expect(env.io.sent("auth:refresh")).toEqual([]);

    env.io.accept();
    env.changeToken("next");

    expect(env.io.sent("auth:refresh")[0].args[0]).toEqual({
      accessToken: "next",
    });
  });

  it("auth:expired → свежий токен по живому соединению", async () => {
    const env = createEnvironment();

    env.transport.initialize();
    env.io.accept();
    env.io.fire("auth:expired", { graceMs: 30_000 });
    await tick();

    expect(env.provider.ensureFreshToken).toHaveBeenCalled();
    expect(env.io.sent("auth:refresh")[0].args[0]).toEqual({
      accessToken: "fresh",
    });
  });

  it("отказ сервера принять токен — принудительное обновление и повтор", async () => {
    const env = createEnvironment();

    env.transport.initialize();
    env.io.accept();
    env.changeToken("rejected");
    env.io.ack("auth:refresh", { ok: false, error: "Токен другой сессии" });
    await tick();

    expect(env.provider.refreshToken).toHaveBeenCalledTimes(1);
    expect(env.io.sent("auth:refresh").at(-1)?.args[0]).toEqual({
      accessToken: "refreshed",
    });

    env.io.ack("auth:refresh", { ok: true });
    await tick();
    expect(env.io.connectCalls).toBe(1);
  });

  it("повторный отказ — переподключение с новым handshake", async () => {
    const env = createEnvironment();

    env.transport.initialize();
    env.io.accept();
    env.changeToken("rejected");
    env.io.ack("auth:refresh", { ok: false });
    await tick();
    env.io.ack("auth:refresh", { ok: false });
    await tick();

    expect(env.io.connectCalls).toBe(2);
    expect(env.transport.state.status).toBe("connecting");
  });

  it("не обновился токен после отказа — переподключение", async () => {
    const env = createEnvironment();

    env.transport.initialize();
    env.io.accept();
    env.provider.refreshToken.mockRejectedValueOnce(new Error("offline"));
    env.changeToken("rejected");
    env.io.ack("auth:refresh", { ok: false });
    await tick();

    expect(env.io.connectCalls).toBe(2);
  });

  it("токен после обновления не сменился — переподключение", async () => {
    const env = createEnvironment();

    env.transport.initialize();
    env.io.accept();
    env.provider.refreshToken.mockImplementationOnce(async () => undefined);
    env.changeToken("rejected");
    env.io.ack("auth:refresh", { ok: false });
    await tick();

    expect(env.io.connectCalls).toBe(2);
  });

  it("без ответа на auth:refresh соединение не трогается", async () => {
    const env = createEnvironment();

    env.transport.initialize();
    env.io.accept();
    env.changeToken("next");
    await tick(10_000);

    expect(env.io.connectCalls).toBe(1);
    expect(env.provider.refreshToken).not.toHaveBeenCalled();
  });
});

describe("SocketTransport: возвращение и сеть", () => {
  it("возвращение поднимает отказавшийся сокет сразу, не пересоздавая", async () => {
    const env = createEnvironment();

    env.transport.initialize();
    env.io.reject("denied");
    env.setAppActive(true);
    await tick();

    expect(env.io.connectCalls).toBe(2);
    expect(env.sockets).toHaveLength(1);
  });

  it("появление сети не ждёт следующей попытки socket.io", async () => {
    const env = createEnvironment();

    env.transport.initialize();
    env.io.transportError();
    env.goOnline();
    await tick();

    expect(env.io.connectCalls).toBe(2);
    expect(env.io.active).toBe(true);
  });

  it("живое соединение проверяется пингом: ответ есть — не трогается", async () => {
    const env = createEnvironment();

    env.transport.initialize();
    env.io.accept();
    await tick(10_000);
    env.setAppActive(true);
    env.goOnline();

    expect(env.io.sent("ping")).toHaveLength(1);

    env.io.fire("pong");
    await tick(10_000);
    expect(env.io.connectCalls).toBe(1);
  });

  it("без ответа на пинг — переподключение тем же сокетом без обновления токена", async () => {
    const env = createEnvironment();

    env.transport.initialize();
    env.io.accept();
    await tick(10_000);
    env.setAppActive(true);
    await tick(5_000);

    expect(env.io.connectCalls).toBe(2);
    expect(env.io.active).toBe(true);
    expect(env.sockets).toHaveLength(1);

    await tick(30_000);
    expect(env.provider.refreshToken).not.toHaveBeenCalled();
  });

  it("только что подключённое соединение пингом не проверяется", async () => {
    const env = createEnvironment();

    env.transport.initialize();
    env.io.accept();
    env.setAppActive(true);
    await tick(9_000);
    env.goOnline();

    expect(env.io.sent("ping")).toEqual([]);
  });

  it("идущую попытку подключения повторное событие не обрывает", async () => {
    const env = createEnvironment();

    env.transport.initialize();
    env.goOnline();
    env.setAppActive(true);
    await tick();
    expect(env.io.connectCalls).toBe(1);

    env.io.transportError();
    env.io.startAttempt();
    env.goOnline();
    await tick();
    expect(env.io.connectCalls).toBe(1);
  });

  it("веб: в фоне сокет не отключается, сеть в фоне поднимает его", async () => {
    const env = createEnvironment();

    env.transport.initialize();
    env.io.accept();
    env.setAppActive(false);
    await tick(10 * 60_000);
    expect(env.io.connected).toBe(true);

    env.io.kick();
    env.provider.refreshToken.mockClear();
    env.goOnline();
    await tick();
    expect(env.io.connectCalls).toBe(2);
  });
});

describe("SocketTransport: отключение в фоне (backgroundSuspendMs)", () => {
  const suspending = () => createEnvironment({ backgroundSuspendMs: 30_000 });

  it("через 30 с в фоне отключается, не пересоздавая сокет и подписчиков", async () => {
    const env = suspending();
    const handler = testRuntime.fn();

    env.transport.initialize();
    env.transport.on("any:event", handler);
    env.io.accept();
    env.setAppActive(false);

    await tick(29_000);
    expect(env.io.connected).toBe(true);

    await tick(1_000);
    expect(env.io.connected).toBe(false);
    expect(env.transport.state.status).toBe("disconnected");

    await tick(60_000);
    expect(env.io.connectCalls).toBe(1);

    env.setAppActive(true);
    await tick();
    expect(env.io.connectCalls).toBe(2);
    expect(env.sockets).toHaveLength(1);

    env.io.accept();
    env.io.fire("any:event");
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it("отключение посреди подключения: по возвращении подключается заново", async () => {
    const env = suspending();

    env.transport.initialize();
    env.setAppActive(false);
    await tick(30_000);
    expect(env.transport.state.status).toBe("disconnected");

    env.setAppActive(true);
    await tick();
    expect(env.io.connectCalls).toBe(2);

    env.io.accept();
    expect(env.transport.state.status).toBe("connected");
  });

  it("короткий уход в фон — без отключения", async () => {
    const env = suspending();

    env.transport.initialize();
    env.io.accept();
    env.setAppActive(false);
    await tick(10_000);
    env.setAppActive(true);
    env.io.fire("pong");
    await tick(60_000);

    expect(env.io.connectCalls).toBe(1);
    expect(env.transport.state.status).toBe("connected");
  });

  it("появление сети в фоне не поднимает сокет", async () => {
    const env = suspending();

    env.transport.initialize();
    env.io.reject("denied");
    env.setAppActive(false);
    env.goOnline();
    await tick();

    expect(env.io.connectCalls).toBe(1);
  });

  it("отключение в фоне, пока обновлялся токен, — без подключения", async () => {
    const env = suspending();
    let finishRefresh: () => void = () => undefined;

    env.transport.initialize();
    env.provider.refreshToken.mockImplementationOnce(
      () =>
        new Promise<void>(resolve => {
          finishRefresh = resolve;
        }),
    );
    env.io.reject("denied");
    env.setAppActive(false);
    await tick(1000);
    await tick(30_000);
    expect(env.transport.state.status).toBe("disconnected");

    finishRefresh();
    await tick();
    expect(env.io.connectCalls).toBe(1);
  });

  it("disconnect отменяет отложенное отключение", async () => {
    const env = suspending();

    env.transport.initialize();
    env.io.accept();
    env.setAppActive(false);
    env.transport.disconnect();
    await tick(30_000);

    expect(env.transport.state.status).toBe("disconnected");
    expect(env.sockets).toHaveLength(1);
  });
});
