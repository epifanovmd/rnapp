import { when } from "mobx";

import { controlledQuery, flush } from "../../__tests__/holder-test-utils";
import { testRuntime } from "../../__tests__/test-runtime";
import { PollingHolder } from "../polling-holder";

const tick = async (ms: number) => {
  testRuntime.advanceTimersByTime(ms);
  await flush();
};

const activity = () => {
  let listener: (value: boolean) => void = () => {};
  const source = {
    isActive: true,
    onChange: (callback: (value: boolean) => void) => {
      listener = callback;

      return () => {
        listener = () => {};
      };
    },
    set: (value: boolean) => {
      source.isActive = value;
      listener(value);
    },
  };

  return source;
};

describe("PollingHolder schedule", () => {
  beforeEach(() => {
    testRuntime.useFakeTimers();
  });

  afterEach(() => {
    testRuntime.useRealTimers();
  });

  it("stays stopped after reset() from a reaction to the start of a tick", async () => {
    const calls: string[] = [];
    const holder = new PollingHolder<string, string>({
      interval: 10,
      queryFn: async value => {
        calls.push(value);

        return { data: value };
      },
    });
    const dispose = when(
      () => holder.isRefreshing,
      () => holder.reset(),
    );

    holder.start("A");
    await flush();
    for (let i = 0; i < 5; i++) await tick(10);

    // Тик остановлен реакцией до вызова запроса: после первой загрузки — ничего.
    expect(holder.isPolling).toBe(false);
    expect(calls).toEqual(["A"]);
    dispose();
  });

  it("restarts from a reaction with the new args only", async () => {
    const calls: string[] = [];
    const holder = new PollingHolder<string, string>({
      interval: 10,
      queryFn: async value => {
        calls.push(value);

        return { data: value };
      },
    });
    const dispose = when(
      () => holder.isRefreshing,
      () => holder.start("B"),
    );

    holder.start("A");
    await flush();
    for (let i = 0; i < 3; i++) await tick(10);

    // Тик с A перезапущен реакцией до вызова запроса: дальше — только B.
    expect(calls[0]).toBe("A");
    expect(calls.length).toBeGreaterThan(2);
    expect(calls.slice(1).every(value => value === "B")).toBe(true);
    dispose();
    holder.stop();
  });

  it("a manual refresh during polling uses the args of the start", async () => {
    const calls: string[] = [];
    const holder = new PollingHolder<string, string>({
      interval: 1000,
      queryFn: async value => {
        calls.push(value);

        return value === "B" && calls.length === 2
          ? { error: { message: "canceled", isCanceled: true } }
          : { data: value };
      },
    });

    holder.start("A");
    await flush();
    holder.start("B");
    await flush();
    await holder.refresh();

    expect(calls).toEqual(["A", "B", "B"]);
    holder.stop();
  });

  it("a manual refresh performs the deferred load with the args of the start", async () => {
    const source = activity();
    const query = controlledQuery<string>();
    const holder = new PollingHolder<string, string>({
      interval: 1000,
      queryFn: query.fn,
      activity: source,
    });

    source.set(false);
    holder.start("B");
    holder.refresh();
    expect(query.calls[0].args[0]).toBe("B");

    query.calls[0].resolve({ data: "B" });
    await flush();
    source.set(true);
    expect(query.calls).toHaveLength(1);
    holder.stop();
  });

  it("continues after a manual load and an activity toggle", async () => {
    const source = activity();
    const query = controlledQuery<string>();
    const holder = new PollingHolder<string, string>({
      interval: 12,
      queryFn: query.fn,
      activity: source,
    });

    holder.start("A");
    query.calls[0].resolve({ data: "A" });
    await flush();

    holder.load("A");
    source.set(false);
    source.set(true);
    query.calls[1].resolve({ data: "A" });
    await flush();
    await tick(12);

    expect(query.calls).toHaveLength(3);
    expect(holder.isPolling).toBe(true);
    holder.stop();
  });
});
