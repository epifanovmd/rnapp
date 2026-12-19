import { deferred, flush } from "../../__tests__/holder-test-utils";
import { testRuntime } from "../../__tests__/test-runtime";
import { type IApiResponse, RequestStatus } from "../../holder.types";
import { KeyedMutationHolder } from "../keyed-mutation-holder";
import { MutationHolder } from "../mutation-holder";

const manual = () => {
  const calls: ((value: IApiResponse<number>) => void)[] = [];
  const mutationFn = () =>
    new Promise<IApiResponse<number>>(resolve => {
      calls.push(resolve);
    });

  return { calls, mutationFn };
};

describe("MutationHolder settled result", () => {
  it("restores a stale call that finished before the canceled latest one", async () => {
    const { calls, mutationFn } = manual();
    const holder = new MutationHolder<number, number>({ mutationFn });

    const first = holder.mutate(1);

    holder.mutate(2);
    calls[0]({ data: 5 });
    await first;
    holder.cancel();

    expect(holder.status).toBe(RequestStatus.Success);
    expect(holder.data).toBe(5);
  });

  it("does not let an older call overwrite a newer settled result", async () => {
    const { calls, mutationFn } = manual();
    const holder = new MutationHolder<number, number>({ mutationFn });

    const first = holder.mutate(1);
    const second = holder.mutate(2);

    calls[1]({ error: { message: "bad" } });
    await second;
    holder.mutate(3);
    calls[0]({ data: 1 });
    await first;
    holder.cancel();

    expect(holder.status).toBe(RequestStatus.Error);
    // Вызов 2 данных не дал: в data — самый поздний успешный mutate.
    expect(holder.data).toBe(1);
  });

  it("checks the signal right before the next callback", async () => {
    const gate = deferred<void>();
    const onSettled = testRuntime.fn();
    const holder = new MutationHolder<void, number>({
      mutationFn: async () => ({ data: 1 }),
      onSuccess: () => gate.promise,
      onSettled,
    });

    const pending = holder.mutate();

    await flush();
    gate.resolve();
    queueMicrotask(() => holder.cancel());

    expect((await pending).isCanceled).toBe(true);
    expect(onSettled).not.toHaveBeenCalled();
  });
});

describe("KeyedMutationHolder cancel", () => {
  it("keeps the error of a finished call when canceling the running one", async () => {
    const { calls, mutationFn } = manual();
    const holder = new KeyedMutationHolder<number, number>({
      keyOf: key => key,
      mutationFn,
    });

    const running = holder.mutate(1);
    const failed = holder.mutate(1);

    calls[1]({ error: { message: "bad" } });
    await failed;
    holder.cancel(1);

    expect(holder.isLoading(1)).toBe(false);
    expect(holder.errorOf(1)).toEqual({ message: "bad" });
    expect((await running).isCanceled).toBe(true);
    expect(holder.errorOf(1)).toEqual({ message: "bad" });

    holder.cancel();
    expect(holder.errorOf(1)).toEqual({ message: "bad" });
    holder.reset(1);
    expect(holder.errorOf(1)).toBeNull();
  });
});
