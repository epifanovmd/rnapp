import { when } from "mobx";

import { controlledQuery, flush } from "../../__tests__/holder-test-utils";
import { testRuntime } from "../../__tests__/test-runtime";
import { HolderStatus } from "../../holder.types";
import { PollingHolder } from "../polling-holder";

const tick = async (ms: number) => {
  testRuntime.advanceTimersByTime(ms);
  await flush();
};

const activity = () => {
  let listener: ((value: boolean) => void) | null = null;
  const source = {
    isActive: true,
    onChange: (callback: (value: boolean) => void) => {
      listener = callback;

      return () => {
        listener = null;
      };
    },
    set: (value: boolean) => {
      source.isActive = value;
      listener?.(value);
    },
  };

  return source;
};

describe("PollingHolder arguments and refetch", () => {
  beforeEach(() => {
    testRuntime.useFakeTimers();
  });

  afterEach(() => {
    testRuntime.useRealTimers();
  });

  it("keeps polling the args of the current start after a canceled response", async () => {
    const args: string[] = [];
    const holder = new PollingHolder<string, string>({
      interval: 10,
      queryFn: async value => {
        args.push(value);

        return value === "B" && args.length === 2
          ? { error: { message: "canceled", isCanceled: true } }
          : { data: value };
      },
    });

    holder.start("A");
    await flush();
    holder.start("B");
    await flush();
    await tick(10);
    await tick(10);

    expect(args).toEqual(["A", "B", "B", "B"]);
    holder.stop();
  });

  it("refetch() requests now with the polling args and restarts the interval", async () => {
    const query = controlledQuery<string>();
    const holder = new PollingHolder<string, string>({
      interval: 100,
      queryFn: query.fn,
    });

    holder.start("A");
    holder.refetch();
    expect(query.calls).toHaveLength(1);

    query.calls[0].resolve({ data: "A" });
    await flush();
    await tick(60);

    holder.refetch();
    expect(query.calls).toHaveLength(2);
    expect(query.calls[1].args[0]).toBe("A");
    query.calls[1].resolve({ data: "A" });
    await flush();

    await tick(60);
    expect(query.calls).toHaveLength(2);
    await tick(40);
    expect(query.calls).toHaveLength(3);
    holder.stop();
  });

  it("refetch() waits while the app is inactive or the load is deferred", async () => {
    const source = activity();
    const query = controlledQuery<string>();
    const holder = new PollingHolder<string, string>({
      interval: 100,
      queryFn: query.fn,
      activity: source,
    });

    holder.start("A");
    query.calls[0].resolve({ data: "A" });
    await flush();

    source.set(false);
    holder.refetch();
    holder.start("B");
    holder.refetch();
    expect(query.calls).toHaveLength(1);

    source.set(true);
    expect(query.calls[1].args[0]).toBe("B");
    holder.stop();

    const idle = new PollingHolder<string>({ queryFn: query.fn });

    idle.refetch();
    expect(idle.isLoading).toBe(true);
    idle.cancel();
  });

  it("does not restart the first load when the app is re-activated", async () => {
    const source = activity();
    const query = controlledQuery<string>();
    const holder = new PollingHolder<string, string>({
      interval: 1000,
      queryFn: query.fn,
      activity: source,
    });

    holder.start("B");
    source.set(false);
    source.set(true);
    await tick(10);

    expect(query.calls).toHaveLength(1);
    expect(query.calls[0].signal.aborted).toBe(false);
    holder.stop();
  });

  it("stop() from a reaction to args cancels the load before it is sent (4.7)", async () => {
    const query = controlledQuery<string>();
    const app = activity();
    const holder = new PollingHolder<string, string>({
      queryFn: query.fn,
      activity: app,
    });

    app.set(false);
    when(
      () => holder.args === "A",
      () => holder.stop(),
    );
    holder.start("A");
    app.set(true);
    await flush();

    expect(query.calls).toHaveLength(0);
    expect(holder.isPolling).toBe(false);
    expect(holder.status).toBe(HolderStatus.Idle);
    expect(holder.args).toBeUndefined();
  });
});
