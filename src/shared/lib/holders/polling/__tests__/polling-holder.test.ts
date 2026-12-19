import { flush } from "../../__tests__/holder-test-utils";
import { testRuntime } from "../../__tests__/test-runtime";
import { type IActivitySource } from "../../holder.types";
import { PollingHolder } from "../polling-holder";

const activity = () => {
  const listeners = new Set<(isActive: boolean) => void>();
  const source = {
    isActive: true,
    onChange: (callback: (isActive: boolean) => void) => {
      listeners.add(callback);

      return () => listeners.delete(callback);
    },
    set: (isActive: boolean) => {
      source.isActive = isActive;
      listeners.forEach(listener => listener(isActive));
    },
    get listeners() {
      return listeners.size;
    },
  };

  return source satisfies IActivitySource;
};

const tick = async (ms: number) => {
  testRuntime.advanceTimersByTime(ms);
  await flush();
};

describe("PollingHolder", () => {
  beforeEach(() => {
    testRuntime.useFakeTimers();
  });

  afterEach(() => {
    testRuntime.useRealTimers();
  });

  it("loads immediately and refreshes by interval", async () => {
    const queryFn = testRuntime.fn(async (id: number) => ({ data: id * 10 }));
    const holder = new PollingHolder<number, number>({
      queryFn,
      interval: 100,
    });

    expect(holder.interval).toBe(100);
    holder.start(1);
    expect(holder.isPolling).toBe(true);
    expect(holder.isLoading).toBe(true);
    await flush();
    expect(holder.data).toBe(10);

    await tick(100);
    expect(queryFn).toHaveBeenCalledTimes(2);

    holder.stop();
    await tick(500);
    expect(queryFn).toHaveBeenCalledTimes(2);
    expect(holder.isPolling).toBe(false);
  });

  it("restarts with new args immediately and keeps the schedule for the same args", async () => {
    const queryFn = testRuntime.fn(async (id: number) => ({ data: id }));
    const holder = new PollingHolder<number, number>({
      queryFn,
      interval: 100,
    });

    holder.start(1);
    await flush();
    await tick(40);

    holder.start(1);
    await flush();
    expect(queryFn).toHaveBeenCalledTimes(1);
    await tick(60);
    expect(queryFn).toHaveBeenCalledTimes(2);

    holder.start(2);
    await flush();
    expect(queryFn).toHaveBeenLastCalledWith(2, expect.anything());
    expect(holder.data).toBe(2);
  });

  it("keeps polling after errors and stops on reset", async () => {
    const queryFn = testRuntime.fn(async () => ({ error: { message: "x" } }));
    const holder = new PollingHolder<number>({ queryFn, interval: 50 });

    holder.start();
    await flush();
    expect(holder.isError).toBe(true);

    await tick(50);
    expect(queryFn).toHaveBeenCalledTimes(2);

    holder.reset();
    expect(holder.isPolling).toBe(false);
    expect(holder.isIdle).toBe(true);
    await tick(200);
    expect(queryFn).toHaveBeenCalledTimes(2);
  });

  it("pauses while the app is inactive and catches up on return", async () => {
    const source = activity();
    const queryFn = testRuntime.fn(async () => ({ data: 1 }));
    const holder = new PollingHolder<number>({
      queryFn,
      interval: 100,
      activity: source,
    });

    holder.start();
    await flush();
    expect(source.listeners).toBe(1);

    source.set(false);
    await tick(300);
    expect(queryFn).toHaveBeenCalledTimes(1);

    source.set(true);
    await tick(0);
    expect(queryFn).toHaveBeenCalledTimes(2);

    source.set(false);
    await tick(100);
    expect(queryFn).toHaveBeenCalledTimes(2);

    holder.stop();
    expect(source.listeners).toBe(0);
  });

  it("does not schedule after a stop during the first load", async () => {
    const queryFn = testRuntime.fn(async () => ({ data: 1 }));
    const holder = new PollingHolder<number>({ queryFn, interval: 50 });

    holder.start();
    holder.stop();
    await flush();
    await tick(200);

    expect(queryFn).toHaveBeenCalledTimes(1);
  });

  it("uses the default interval", () => {
    expect(new PollingHolder<number>().interval).toBe(5000);
  });
});
