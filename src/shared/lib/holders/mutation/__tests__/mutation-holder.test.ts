import {
  cancelError,
  cancelResponse,
  deferred,
  flush,
} from "../../__tests__/holder-test-utils";
import { testRuntime } from "../../__tests__/test-runtime";
import {
  type IApiResponse,
  type IHolderResult,
  RequestStatus,
} from "../../holder.types";
import { type IMutationContext, MutationHolder } from "../mutation-holder";

describe("MutationHolder", () => {
  it("mutates, stores data and variables", async () => {
    const holder = new MutationHolder<number, string>({
      mutationFn: async value => ({ data: `v${value}` }),
    });

    expect(holder.isIdle).toBe(true);

    const pending = holder.mutate(1);

    expect(holder.isLoading).toBe(true);
    expect(holder.isBusy).toBe(true);
    expect(holder.variables).toBe(1);

    expect(await pending).toEqual({
      data: "v1",
      error: null,
      isCanceled: false,
    });
    expect(holder.isSuccess).toBe(true);
    expect(holder.data).toBe("v1");
  });

  it("stores response errors and thrown errors", async () => {
    const holder = new MutationHolder<boolean, string>({
      mutationFn: async shouldThrow => {
        if (shouldThrow) throw new Error("thrown");

        return { error: { message: "bad" } };
      },
    });

    expect((await holder.mutate(false)).error).toEqual({ message: "bad" });
    expect(holder.isError).toBe(true);
    expect((await holder.mutate(true)).error?.message).toBe("thrown");
  });

  it("reports a missing mutationFn as an error", async () => {
    const holder = new MutationHolder();

    expect((await holder.mutate()).error?.message).toContain("mutationFn");
  });

  it("awaits callbacks before success and passes args", async () => {
    const gate = deferred<void>();
    const onSuccess = testRuntime.fn(() => gate.promise);
    const onSettled = testRuntime.fn();
    const holder = new MutationHolder<number, string>({
      mutationFn: async value => ({ data: `v${value}` }),
      onSuccess,
      onSettled,
    });

    const pending = holder.mutate(2);

    await flush();
    expect(onSuccess).toHaveBeenCalledWith("v2", 2);
    expect(holder.isLoading).toBe(true);

    gate.resolve();
    await pending;

    expect(holder.isSuccess).toBe(true);
    expect(onSettled).toHaveBeenCalledWith(
      { data: "v2", error: null, isCanceled: false },
      2,
    );
  });

  it("turns a failing callback into an error", async () => {
    const onError = testRuntime.fn();
    const holder = new MutationHolder<void, string>({
      mutationFn: async () => ({ data: "ok" }),
      onSuccess: () => {
        throw new Error("callback");
      },
      onError,
    });

    const result = await holder.mutate();

    expect(result.error?.message).toBe("callback");
    expect(onError).toHaveBeenCalledWith({ message: "callback" }, undefined);
    expect(holder.isError).toBe(true);

    const settledFails = new MutationHolder<void, string>({
      mutationFn: async () => ({ error: { message: "bad" } }),
      onSettled: () => {
        throw "settled";
      },
    });

    expect((await settledFails.mutate()).error?.message).toBe("settled");
  });

  it("treats canceled responses as neither success nor error", async () => {
    const onSuccess = testRuntime.fn();
    const onError = testRuntime.fn();
    const holder = new MutationHolder<boolean, string>({
      mutationFn: async thrown =>
        thrown ? Promise.reject(cancelError) : cancelResponse,
      onSuccess,
      onError,
    });

    expect((await holder.mutate(false)).isCanceled).toBe(true);
    expect((await holder.mutate(true)).isCanceled).toBe(true);
    expect(holder.isIdle).toBe(true);
    expect(onSuccess).not.toHaveBeenCalled();
    expect(onError).not.toHaveBeenCalled();
  });

  it("restores success after a canceled call when data exists", async () => {
    let cancel = false;
    const holder = new MutationHolder<void, string>({
      mutationFn: async () => (cancel ? cancelResponse : { data: "ok" }),
    });

    await holder.mutate();
    cancel = true;
    await holder.mutate();

    expect(holder.status).toBe(RequestStatus.Success);
  });

  it("applies only the latest call to state", async () => {
    const calls: ((value: IApiResponse<string>) => void)[] = [];
    const holder = new MutationHolder<number, string>({
      mutationFn: () =>
        new Promise(resolve => {
          calls.push(resolve);
        }),
    });

    const first = holder.mutate(1);
    const second = holder.mutate(2);

    calls[1]({ data: "second" });
    await second;
    calls[0]({ data: "first" });

    expect((await first).data).toBe("first");
    expect(holder.data).toBe("second");

    const third = holder.mutate(3);
    const fourth = holder.mutate(4);

    calls[2]({ data: "third" });
    await third;
    expect(holder.isLoading).toBe(true);
    calls[3](cancelResponse);
    await fourth;
    calls.length = 0;
  });

  it("cancel() aborts calls and skips their callbacks", async () => {
    const onSuccess = testRuntime.fn();
    let context!: IMutationContext;
    const request = deferred<IApiResponse<string>>();
    const holder = new MutationHolder<void, string>({
      mutationFn: (_, ctx) => {
        context = ctx;

        return request.promise;
      },
      onSuccess,
    });

    holder.cancel();

    const pending = holder.mutate();

    holder.cancel();
    expect(context.signal.aborted).toBe(true);
    expect(holder.isIdle).toBe(true);

    request.resolve({ data: "late" });

    expect((await pending).isCanceled).toBe(true);
    expect(onSuccess).not.toHaveBeenCalled();
    expect(holder.data).toBeNull();
  });

  it("reports progress of the latest call", async () => {
    const request = deferred<IApiResponse<string>>();
    let context!: IMutationContext;
    const holder = new MutationHolder<void, string>({
      mutationFn: (_, ctx) => {
        context = ctx;

        return request.promise;
      },
    });

    const pending = holder.mutate();

    context.onProgress(0.5);
    expect(holder.progress).toBe(0.5);

    const stale = context;

    holder.mutate();
    stale.onProgress(0.9);
    expect(holder.progress).toBeNull();

    holder.reset();
    request.resolve({ data: "x" });
    await pending;
    expect(holder.variables).toBeUndefined();
  });

  it("runs one-off operations without touching data", async () => {
    const onSuccess = testRuntime.fn();
    const holder = new MutationHolder<void, string>({ onSuccess });

    const result: IHolderResult<number> = await holder.run(
      async ({ signal }) => ({
        data: signal.aborted ? 0 : 42,
      }),
    );

    expect(result.data).toBe(42);
    expect(holder.data).toBeNull();
    expect(holder.isSuccess).toBe(true);
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it("resolves as canceled when canceled synchronously by the request", async () => {
    const holder: MutationHolder<void, string> = new MutationHolder<
      void,
      string
    >({
      mutationFn: () => {
        holder.cancel();

        return new Promise(() => undefined);
      },
    });

    expect((await holder.mutate()).isCanceled).toBe(true);
  });

  it("cancel() keeps success when data exists", async () => {
    let pending = false;
    const holder = new MutationHolder<void, string>({
      mutationFn: async () =>
        pending ? new Promise(() => undefined) : { data: "ok" },
    });

    await holder.mutate();
    pending = true;
    holder.mutate();
    holder.cancel();

    expect(holder.status).toBe(RequestStatus.Success);
    expect(holder.data).toBe("ok");
  });
});
