import { runInAction, when } from "mobx";

import { controlledQuery, flush } from "../../__tests__/holder-test-utils";
import { testRuntime } from "../../__tests__/test-runtime";
import { PollingHolder } from "../polling-holder";

const tick = async (ms: number) => {
  testRuntime.advanceTimersByTime(ms);
  await flush();
};

const activity = (initial: boolean) => {
  let listener: (value: boolean) => void = () => {};
  const source = {
    isActive: initial,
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

const recorder = () => {
  const calls: string[] = [];
  const queryFn = async (value: string) => {
    calls.push(value);

    return { data: value };
  };

  return { calls, queryFn };
};

describe("PollingHolder schedule on request steps", () => {
  beforeEach(() => {
    testRuntime.useFakeTimers();
  });

  afterEach(() => {
    testRuntime.useRealTimers();
  });

  it("keeps the interval after a tick canceled by a reaction registered before start", async () => {
    const { calls, queryFn } = recorder();
    const holder = new PollingHolder<string, string>({
      interval: 100,
      queryFn,
    });
    const dispose = when(
      () => holder.isRefreshing,
      () => holder.cancel(),
    );

    holder.start("A");
    await flush();
    for (let i = 0; i < 4; i++) await tick(100);

    // Тик на 100 мс отменён до отправки; дальше — на 200, 300, 400 мс.
    expect(calls).toHaveLength(4);
    expect(holder.isPolling).toBe(true);
    dispose();
    holder.stop();
  });

  it("keeps the interval after refetch and cancel in one action", async () => {
    const { calls, queryFn } = recorder();
    const holder = new PollingHolder<string, string>({
      interval: 100,
      queryFn,
    });

    holder.start("A");
    await flush();
    runInAction(() => {
      holder.refetch();
      holder.cancel();
    });
    await flush();
    await tick(100);

    expect(calls).toHaveLength(3);
    holder.stop();
  });

  it("an old timer does not supersede a manual request", async () => {
    for (const manual of ["refresh", "load"] as const) {
      const query = controlledQuery<string>();
      const holder = new PollingHolder<string, string>({
        interval: 100,
        queryFn: query.fn,
      });

      holder.start("A");
      query.calls[0].resolve({ data: "A" });
      await flush();
      await tick(90);

      const request = holder[manual]("B");

      await tick(10);
      expect(query.calls).toHaveLength(2);
      expect(query.calls[1].signal.aborted).toBe(false);

      await tick(50);
      query.calls[1].resolve({ data: "B" });
      expect((await request).isCanceled).toBe(false);

      await tick(99);
      expect(query.calls).toHaveLength(2);
      await tick(1);
      expect(query.calls).toHaveLength(3);
      holder.stop();
    }
  });

  it("a manual request during a background start satisfies the deferred load", async () => {
    for (const manual of ["refresh", "load"] as const) {
      const source = activity(false);
      const query = controlledQuery<string>();
      const holder = new PollingHolder<string, string>({
        interval: 100,
        queryFn: query.fn,
        activity: source,
      });

      holder.start("A");
      holder[manual]("A");
      source.set(true);

      expect(query.calls).toHaveLength(1);
      expect(query.calls[0].signal.aborted).toBe(false);

      query.calls[0].resolve({ data: "A" });
      await flush();
      await tick(99);
      expect(query.calls).toHaveLength(1);
      await tick(1);
      expect(query.calls).toHaveLength(2);
      holder.stop();
    }
  });

  it("a request finished while inactive schedules nothing until activation", async () => {
    const source = activity(true);
    const query = controlledQuery<string>();
    const holder = new PollingHolder<string, string>({
      interval: 100,
      queryFn: query.fn,
      activity: source,
    });

    holder.start("A");
    source.set(false);
    query.calls[0].resolve({ data: "A" });
    await flush();
    await tick(500);
    expect(query.calls).toHaveLength(1);

    source.set(true);
    await tick(0);
    expect(query.calls).toHaveLength(2);
    expect(query.calls[1].args[0]).toBe("A");
    holder.stop();
  });

  it("manual data during the first request does not let activation or refetch cancel it", async () => {
    const source = activity(true);
    const query = controlledQuery<string>();
    const holder = new PollingHolder<string, string>({
      interval: 100,
      queryFn: query.fn,
      activity: source,
    });

    holder.start("A");
    holder.setData("manual");
    source.set(false);
    source.set(true);
    holder.refetch();
    await tick(1);

    expect(query.calls).toHaveLength(1);
    expect(query.calls[0].signal.aborted).toBe(false);
    holder.stop();
  });
});
