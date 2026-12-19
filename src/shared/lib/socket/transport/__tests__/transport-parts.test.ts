import { EmitQueue } from "../emit-queue";
import { ReconnectScheduler } from "../reconnect-scheduler";
import type { AppSocket } from "../socket.transport.types";
import { createEnvironment, tick } from "./io-test-utils";
import { testRuntime } from "./test-runtime";

// Транспорт тянет сервис сети, а тот — нативный модуль NetInfo.
jest.mock("@react-native-community/netinfo", () => ({}));

beforeEach(() => {
  testRuntime.useFakeTimers();
});

afterEach(() => {
  testRuntime.useRealTimers();
  testRuntime.restoreAllMocks();
});

describe("ReconnectScheduler", () => {
  it("задержка растёт до 10 с с разбросом ±20%", async () => {
    const delays: number[] = [];
    const measure = async (scheduler: ReconnectScheduler) => {
      let elapsed = 0;
      let done = false;

      scheduler.schedule(() => {
        done = true;
      });
      while (!done) {
        await tick(100);
        elapsed += 100;
      }
      delays.push(elapsed);
    };
    const low = new ReconnectScheduler(() => 0);
    const high = new ReconnectScheduler(() => 1);

    await measure(low);
    await measure(high);
    for (let i = 0; i < 5; i++) await measure(high);

    expect(delays.slice(0, 2)).toEqual([800, 1200]);
    expect(delays.at(-1)).toBe(12_000);
  });

  it("один таймер; reset отменяет его и сбрасывает попытки", async () => {
    const scheduler = new ReconnectScheduler(() => 0.5);
    const run = testRuntime.fn();

    scheduler.schedule(run);
    scheduler.schedule(run);
    scheduler.reset();
    await tick(10_000);
    expect(run).not.toHaveBeenCalled();

    scheduler.schedule(run);
    await tick(1000);
    expect(run).toHaveBeenCalledTimes(1);
  });
});

describe("EmitQueue", () => {
  it("хранит не больше maxSize — отбрасывает самые старые", () => {
    const queue = new EmitQueue({ maxSize: 2, ttlMs: 60_000 });
    const sent: number[] = [];

    [1, 2, 3].forEach(value => queue.enqueue(() => sent.push(value)));
    queue.flush({} as AppSocket);
    queue.flush({} as AppSocket);

    expect(sent).toEqual([2, 3]);
  });

  it("clear удаляет всё", () => {
    const queue = new EmitQueue();
    const send = testRuntime.fn();

    queue.enqueue(send);
    queue.clear();
    queue.flush({} as AppSocket);

    expect(send).not.toHaveBeenCalled();
  });
});

describe("проверка соединения", () => {
  it("идущая проверка не повторяется", async () => {
    const env = createEnvironment();

    env.transport.initialize();
    env.io.accept();
    await tick(10_000);
    env.setAppActive(true);
    env.goOnline();
    env.setAppActive(true);

    expect(env.io.sent("ping")).toHaveLength(1);

    env.io.fire("pong");
    await tick();
    env.goOnline();
    expect(env.io.sent("ping")).toHaveLength(2);
  });

  it("сокет пересоздан, пока шла проверка, — новый не трогается", async () => {
    const env = createEnvironment();

    env.transport.initialize();
    env.io.accept();
    await tick(10_000);
    env.setAppActive(true);
    env.transport.disconnect();
    env.transport.connect().catch(() => undefined);
    env.io.accept();
    await tick(5_000);

    expect(env.sockets).toHaveLength(2);
    expect(env.io.connectCalls).toBe(1);
  });
});
