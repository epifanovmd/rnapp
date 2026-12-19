import { deferred, flush } from "../../__tests__/holder-test-utils";
import { testRuntime } from "../../__tests__/test-runtime";
import { type IApiResponse, RequestStatus } from "../../holder.types";
import { KeyedMutationHolder } from "../keyed-mutation-holder";
import { MutationHolder } from "../mutation-holder";

const manual = () => {
  const calls: ((value: IApiResponse<string>) => void)[] = [];
  const mutationFn = () =>
    new Promise<IApiResponse<string>>(resolve => {
      calls.push(resolve);
    });

  return { calls, mutationFn };
};

describe("MutationHolder cancellation", () => {
  it("cancel() of a stale call keeps the result of the latest one", async () => {
    const { calls, mutationFn } = manual();
    const holder = new MutationHolder<number, string>({ mutationFn });

    holder.mutate(1);
    const latest = holder.mutate(2);

    calls[1]({ error: { message: "bad" } });
    await latest;
    holder.cancel();

    expect(holder.status).toBe(RequestStatus.Error);
    expect(holder.error).toEqual({ message: "bad" });
  });

  it("restores success without data after canceling the next call", async () => {
    const { calls, mutationFn } = manual();
    const holder = new MutationHolder<void, string>({ mutationFn });

    const first = holder.mutate();

    calls[0]({ data: null });
    await first;
    holder.mutate();
    holder.cancel();

    expect(holder.status).toBe(RequestStatus.Success);
  });

  it("clears progress after a canceled response", async () => {
    const holder = new MutationHolder<void, string>({
      mutationFn: async (_, { onProgress }) => {
        onProgress(0.5);

        return { error: { message: "canceled", isCanceled: true } };
      },
    });

    await holder.mutate();

    expect(holder.status).toBe(RequestStatus.Idle);
    expect(holder.progress).toBeNull();
  });

  it("stops the callbacks after a cancel during onSuccess", async () => {
    const gate = deferred<void>();
    const onSettled = testRuntime.fn();
    const onError = testRuntime.fn();
    const holder = new MutationHolder<void, string>({
      mutationFn: async () => ({ data: "x" }),
      onSuccess: async () => {
        await gate.promise;
        throw new Error("late");
      },
      onError,
      onSettled,
    });

    const pending = holder.mutate();

    await flush();
    holder.cancel();
    gate.resolve();

    expect((await pending).isCanceled).toBe(true);
    await flush();
    expect(onError).not.toHaveBeenCalled();
    expect(onSettled).not.toHaveBeenCalled();
  });

  it("stops after a cancel during onError or onSettled", async () => {
    const errorGate = deferred<void>();
    const onSettled = testRuntime.fn();
    const failing = new MutationHolder<void, string>({
      mutationFn: async () => ({ error: { message: "bad" } }),
      onError: () => errorGate.promise,
      onSettled,
    });

    const first = failing.mutate();

    await flush();
    failing.cancel();
    errorGate.resolve();
    expect((await first).isCanceled).toBe(true);
    expect(onSettled).not.toHaveBeenCalled();

    const settledGate = deferred<void>();
    const settling = new MutationHolder<void, string>({
      mutationFn: async () => ({ data: "ok" }),
      onSettled: () => settledGate.promise,
    });

    const second = settling.mutate();

    await flush();
    settling.cancel();
    settledGate.resolve();
    expect((await second).isCanceled).toBe(true);
    expect(settling.data).toBeNull();
  });

  it("calls onSettled even when onError throws", async () => {
    const onSettled = testRuntime.fn();
    const holder = new MutationHolder<void, string>({
      mutationFn: async () => ({ error: { message: "bad" } }),
      onError: () => {
        throw new Error("handler");
      },
      onSettled,
    });

    const result = await holder.mutate();

    expect(onSettled).toHaveBeenCalledTimes(1);
    expect(result.error?.message).toBe("handler");
  });
});

describe("KeyedMutationHolder release", () => {
  const setup = () => {
    const { calls, mutationFn } = manual();
    const holder = new KeyedMutationHolder<number, string>({
      keyOf: key => key,
      mutationFn,
    });

    return { calls, holder };
  };

  it("keeps the error of the latest call when a stale one succeeds", async () => {
    const { calls, holder } = setup();

    const stale = holder.mutate(1);
    const latest = holder.mutate(1);

    calls[1]({ error: { message: "bad" } });
    await latest;
    calls[0]({ data: "ok" });
    await stale;

    expect(holder.errorOf(1)).toEqual({ message: "bad" });
  });

  it("keeps the key while another call with it is running", async () => {
    const { calls, holder } = setup();

    const first = holder.mutate(1);
    const second = holder.mutate(1);

    calls[1]({ data: "second" });
    await second;

    expect(holder.isLoading(1)).toBe(true);
    holder.cancel(1);
    expect((await first).isCanceled).toBe(true);
    expect(holder.isLoading(1)).toBe(false);
  });
});
