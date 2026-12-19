import { when } from "mobx";

import { controlledQuery, flush } from "../../__tests__/holder-test-utils";
import { testRuntime } from "../../__tests__/test-runtime";
import { PollingHolder } from "../polling-holder";

const tick = async (ms: number) => {
  testRuntime.advanceTimersByTime(ms);
  await flush();
};

describe("PollingHolder request tracking", () => {
  beforeEach(() => {
    testRuntime.useFakeTimers();
  });

  afterEach(() => {
    testRuntime.useRealTimers();
  });

  it("a stale response does not schedule over a refetch started from a reaction", async () => {
    const query = controlledQuery<string>();
    const holder = new PollingHolder<string, string>({
      interval: 15,
      queryFn: query.fn,
    });
    const dispose = when(
      () => holder.isSuccess,
      () => holder.refetch(),
    );

    holder.start("A");
    query.calls[0].resolve({ data: "A" });
    await flush();
    await tick(36);

    expect(query.calls).toHaveLength(2);
    expect(query.calls.map(call => call.signal.aborted)).toEqual([
      false,
      false,
    ]);
    dispose();
    holder.stop();
  });

  it("a manual refresh during polling keeps the schedule", async () => {
    let active = true;
    let listener: (value: boolean) => void = () => {};
    const query = controlledQuery<string>();
    const holder = new PollingHolder<string>({
      interval: 15,
      queryFn: query.fn,
      activity: {
        get isActive() {
          return active;
        },
        onChange: callback => {
          listener = callback;

          return () => {};
        },
      },
    });

    holder.start();
    query.calls[0].resolve({ data: "1" });
    await flush();

    holder.refresh();
    active = false;
    listener(false);
    active = true;
    listener(true);
    query.calls[1].resolve({ data: "2" });
    await flush();
    await tick(15);

    expect(query.calls).toHaveLength(3);
    expect(holder.isPolling).toBe(true);
    holder.stop();
  });

  it("polls explicit undefined args instead of the restored previous ones", async () => {
    const args: (string | undefined)[] = [];
    const holder = new PollingHolder<string, string | undefined>({
      interval: 10,
      queryFn: async value => {
        args.push(value);

        return value === undefined && args.length === 2
          ? { error: { message: "canceled", isCanceled: true } }
          : { data: String(value) };
      },
    });

    holder.start("A");
    await flush();
    holder.start(undefined);
    await flush();
    await tick(10);
    await tick(10);

    expect(args).toEqual(["A", undefined, undefined, undefined]);
    holder.stop();
  });
});
