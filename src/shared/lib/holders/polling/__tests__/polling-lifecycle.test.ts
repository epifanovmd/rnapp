import { flush } from "../../__tests__/holder-test-utils";
import { testRuntime } from "../../__tests__/test-runtime";
import { type IApiResponse, type IRequestContext } from "../../holder.types";
import { PollingHolder } from "../polling-holder";

const tick = async (ms: number) => {
  testRuntime.advanceTimersByTime(ms);
  await flush();
};

const activity = (isActive: boolean) => {
  let listener: ((value: boolean) => void) | null = null;
  const source = {
    isActive,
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

describe("PollingHolder lifecycle", () => {
  beforeEach(() => {
    testRuntime.useFakeTimers();
  });

  afterEach(() => {
    testRuntime.useRealTimers();
  });

  it("keeps polling when a stale request finishes after a restart", async () => {
    const pending: ((value: IApiResponse<number>) => void)[] = [];
    const queryFn = testRuntime.fn(
      (id: number) =>
        new Promise<IApiResponse<number>>(resolve => {
          pending.push(value => resolve(value ?? { data: id }));
        }),
    );
    const holder = new PollingHolder<number, number>({ queryFn, interval: 20 });

    holder.start(1);
    pending[0]({ data: 1 });
    await flush();

    holder.start(2);
    holder.start(2);
    pending.forEach(resolve => resolve({ data: 2 }));
    await flush();

    for (let i = 0; i < 4; i++) {
      await tick(20);
      pending.forEach(resolve => resolve({ data: 2 }));
      await flush();
    }

    expect(holder.isPolling).toBe(true);
    expect(queryFn.mock.calls.length).toBeGreaterThanOrEqual(5);
    holder.stop();
  });

  it("stop() cancels the request in flight", async () => {
    let signal!: AbortSignal;
    let resolve!: (value: IApiResponse<number>) => void;
    const holder = new PollingHolder<number>({
      queryFn: (_: void, context: IRequestContext) => {
        signal = context.signal;

        return new Promise(res => {
          resolve = res;
        });
      },
    });

    holder.start();
    holder.stop();
    resolve({ data: 5 });
    await flush();

    expect(signal.aborted).toBe(true);
    expect(holder.data).toBeNull();
  });

  it("defers the first load until the app is active", async () => {
    const source = activity(false);
    const queryFn = testRuntime.fn(async (id: number) => ({ data: id }));
    const holder = new PollingHolder<number, number>({
      queryFn,
      interval: 100,
      activity: source,
    });

    holder.start(7);
    await flush();
    expect(queryFn).not.toHaveBeenCalled();

    source.set(true);
    await flush();
    expect(queryFn).toHaveBeenCalledWith(7, expect.anything());
    expect(holder.data).toBe(7);

    holder.stop();
  });

  it("does not schedule while inactive and resumes on activation", async () => {
    const source = activity(true);
    let resolve!: (value: IApiResponse<number>) => void;
    const queryFn = testRuntime.fn(
      () =>
        new Promise<IApiResponse<number>>(res => {
          resolve = res;
        }),
    );
    const holder = new PollingHolder<number>({
      queryFn,
      interval: 50,
      activity: source,
    });

    holder.start();
    source.set(false);
    resolve({ data: 1 });
    await tick(200);
    expect(queryFn).toHaveBeenCalledTimes(1);

    source.set(true);
    await tick(50);
    expect(queryFn).toHaveBeenCalledTimes(2);
    holder.stop();
  });
});
