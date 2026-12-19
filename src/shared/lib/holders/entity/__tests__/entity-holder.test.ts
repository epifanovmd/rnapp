import {
  cancelError,
  cancelResponse,
  controlledQuery,
  deferred,
} from "../../__tests__/holder-test-utils";
import { testRuntime } from "../../__tests__/test-runtime";
import { HolderStatus, type IApiResponse } from "../../holder.types";
import { EntityHolder } from "../entity-holder";

describe("EntityHolder", () => {
  it("starts idle or with initial data", () => {
    const empty = new EntityHolder<number>();

    expect(empty.isIdle).toBe(true);
    expect(empty.isReady).toBe(false);
    expect(empty.args).toBeUndefined();

    const filled = new EntityHolder<number>({ initialData: 1 });

    expect(filled.data).toBe(1);
    expect(filled.isSuccess).toBe(true);
    expect(filled.isFilled).toBe(true);
    expect(filled.isReady).toBe(true);
  });

  it("loads by args and passes an abort signal", async () => {
    const query = controlledQuery<string>();
    const holder = new EntityHolder<string, number>({ queryFn: query.fn });

    const pending = holder.load(7);

    expect(holder.isLoading).toBe(true);
    expect(holder.isBusy).toBe(true);
    expect(holder.args).toBe(7);
    expect(query.calls[0].args[0]).toBe(7);
    expect(query.calls[0].signal.aborted).toBe(false);

    query.calls[0].resolve({ data: "seven" });

    expect(await pending).toEqual({
      data: "seven",
      error: null,
      isCanceled: false,
    });
    expect(holder.data).toBe("seven");
    expect(holder.isSuccess).toBe(true);
  });

  it("treats an empty response as loaded without data", async () => {
    const holder = new EntityHolder<string>({
      queryFn: async () => ({ data: null }),
    });

    await holder.load();

    expect(holder.isEmpty).toBe(true);
    expect(holder.isFilled).toBe(false);
  });

  it("keeps data visible while refreshing with the last args", async () => {
    const query = controlledQuery<string>();
    const holder = new EntityHolder<string, number>({ queryFn: query.fn });

    const first = holder.load(1);

    query.calls[0].resolve({ data: "one" });
    await first;

    const refreshing = holder.refresh();

    expect(holder.isRefreshing).toBe(true);
    expect(holder.isReady).toBe(true);
    expect(holder.data).toBe("one");
    expect(query.calls[1].args[0]).toBe(1);

    query.calls[1].resolve({ data: "uno" });
    await refreshing;

    const next = holder.refresh(2);

    expect(query.calls[2].args[0]).toBe(2);
    query.calls[2].resolve({ data: "two" });
    await next;
    expect(holder.data).toBe("two");
    expect(holder.args).toBe(2);
  });

  it("refreshes without previous result as a plain load", () => {
    const holder = new EntityHolder<string>({
      queryFn: () => new Promise(() => undefined),
    });

    holder.refresh();

    expect(holder.isLoading).toBe(true);
  });

  it("applies only the latest response and aborts the previous one", async () => {
    const query = controlledQuery<string>();
    const holder = new EntityHolder<string, number>({ queryFn: query.fn });

    const first = holder.load(1);
    const second = holder.load(2);

    expect(query.calls[0].signal.aborted).toBe(true);

    query.calls[1].resolve({ data: "two" });
    query.calls[0].resolve({ data: "one" });

    expect(await first).toEqual({ data: null, error: null, isCanceled: true });
    expect(await second).toEqual({
      data: "two",
      error: null,
      isCanceled: false,
    });
    expect(holder.data).toBe("two");
  });

  it("calls cancel() of a cancellable promise when superseded", async () => {
    const cancel = testRuntime.fn();
    const holder = new EntityHolder<string, number>({
      queryFn: () =>
        Object.assign(new Promise<IApiResponse<string>>(() => undefined), {
          cancel,
        }),
    });

    holder.load(1);
    holder.load(2);

    expect(cancel).toHaveBeenCalledTimes(1);
  });

  it("stores response errors and thrown errors", async () => {
    const holder = new EntityHolder<string, boolean>({
      queryFn: async shouldThrow => {
        if (shouldThrow) throw new Error("thrown");

        return { error: { message: "response", status: 500 } };
      },
    });

    expect(await holder.load(false)).toEqual({
      data: null,
      error: { message: "response", status: 500 },
      isCanceled: false,
    });
    expect(holder.isError).toBe(true);
    expect(holder.isReady).toBe(true);

    await holder.load(true);
    expect(holder.error?.message).toBe("thrown");
  });

  it("reports a missing queryFn as an error", async () => {
    const holder = new EntityHolder<string>();

    const result = await holder.load();

    expect(result.error?.message).toContain("queryFn is not configured");
  });

  it("restores the previous state on a canceled response", async () => {
    const holder = new EntityHolder<string, number>({
      initialData: "cached",
      queryFn: async id =>
        id === 1 ? cancelResponse : Promise.reject(cancelError),
    });

    expect(await holder.refresh(1)).toEqual({
      data: null,
      error: null,
      isCanceled: true,
    });
    expect(holder.status).toBe(HolderStatus.Success);
    expect(holder.data).toBe("cached");

    await holder.refresh(2);
    expect(holder.status).toBe(HolderStatus.Success);
  });

  it("cancel() aborts the request and restores the previous state", async () => {
    const query = controlledQuery<string>();
    const holder = new EntityHolder<string>({ queryFn: query.fn });

    holder.cancel();
    expect(holder.isIdle).toBe(true);

    const pending = holder.load();

    holder.cancel();

    expect(query.calls[0].signal.aborted).toBe(true);
    expect(holder.isIdle).toBe(true);

    query.calls[0].resolve({ data: "late" });

    expect((await pending).isCanceled).toBe(true);
    expect(holder.data).toBeNull();
  });

  it("cancel() keeps a previous error", async () => {
    const holder = new EntityHolder<string, boolean>({
      queryFn: fail =>
        fail
          ? Promise.resolve({ error: { message: "bad" } })
          : new Promise(() => undefined),
    });

    await holder.load(true);
    holder.load(false);
    holder.cancel();

    expect(holder.isError).toBe(true);
    expect(holder.error).toEqual({ message: "bad" });
  });

  it("reset() discards a request in flight", async () => {
    const request = deferred<IApiResponse<string>>();
    const holder = new EntityHolder<string>({ queryFn: () => request.promise });

    const pending = holder.load();

    holder.reset();
    request.resolve({ data: "stale" });
    await pending;

    expect(holder.data).toBeNull();
    expect(holder.status).toBe(HolderStatus.Idle);
    expect(holder.args).toBeUndefined();
  });

  it("sets and updates data locally", () => {
    const holder = new EntityHolder<{ count: number }>();

    holder.updateData(data => ({ count: data.count + 1 }));
    expect(holder.data).toBeNull();

    holder.setData({ count: 1 });
    holder.updateData(data => ({ count: data.count + 1 }));

    expect(holder.data).toEqual({ count: 2 });
    expect(holder.isSuccess).toBe(true);
  });

  it("loads with a one-off request", async () => {
    const holder = new EntityHolder<string>({ initialData: "a" });

    const pending = holder.fromApi(async ({ signal }) => ({
      data: signal.aborted ? "aborted" : "b",
    }));

    expect(holder.isLoading).toBe(true);
    await pending;
    expect(holder.data).toBe("b");

    const refresh = holder.fromApi(async () => ({ data: "c" }), {
      refresh: true,
    });

    expect(holder.isRefreshing).toBe(true);
    await refresh;
    expect(holder.data).toBe("c");
  });

  it("binds methods for destructuring", async () => {
    const holder = new EntityHolder<string>({
      queryFn: async () => ({ data: "bound" }),
    });
    const { load, setData } = holder;

    await load();
    expect(holder.data).toBe("bound");
    setData("set");
    expect(holder.data).toBe("set");
  });
});
