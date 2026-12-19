import { testRuntime } from "../../__tests__/test-runtime";
import { PollingTimer } from "../polling-timer";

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
    isWatched: () => listener !== null,
  };

  return source;
};

describe("PollingTimer", () => {
  beforeEach(() => {
    testRuntime.useFakeTimers();
  });

  afterEach(() => {
    testRuntime.useRealTimers();
  });

  it("restart() runs after the full interval, resume() after the rest", () => {
    const timer = new PollingTimer(1000);
    const run = testRuntime.fn();

    expect(timer.isActive).toBe(true);

    timer.restart(run);
    testRuntime.advanceTimersByTime(400);
    timer.resume(run);
    testRuntime.advanceTimersByTime(599);
    expect(run).not.toHaveBeenCalled();
    testRuntime.advanceTimersByTime(1);
    expect(run).toHaveBeenCalledTimes(1);

    // Интервал уже прошёл — сразу.
    timer.resume(run);
    testRuntime.advanceTimersByTime(0);
    expect(run).toHaveBeenCalledTimes(2);
  });

  it("clear() drops the pending run; one timer at a time", () => {
    const timer = new PollingTimer(1000);
    const first = testRuntime.fn();
    const second = testRuntime.fn();

    timer.restart(first);
    timer.restart(second);
    testRuntime.advanceTimersByTime(1000);
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);

    timer.restart(first);
    timer.clear();
    timer.clear();
    testRuntime.advanceTimersByTime(1000);
    expect(first).not.toHaveBeenCalled();
  });

  it("pauses while inactive and calls back on activation", () => {
    const source = activity();
    const timer = new PollingTimer(1000, source);
    const run = testRuntime.fn();
    const onActive = testRuntime.fn();

    timer.watch(onActive);
    timer.restart(run);
    source.set(false);
    expect(timer.isActive).toBe(false);
    testRuntime.advanceTimersByTime(1000);
    expect(run).not.toHaveBeenCalled();

    timer.restart(run);
    testRuntime.advanceTimersByTime(1000);
    expect(run).not.toHaveBeenCalled();

    source.set(true);
    expect(onActive).toHaveBeenCalledTimes(1);

    timer.unwatch();
    expect(source.isWatched()).toBe(false);
    timer.unwatch();
  });
});
