import {
  controlledQuery,
  item,
  keyOf,
  type TestItem,
} from "../../__tests__/holder-test-utils";
import { HolderStatus } from "../../holder.types";
import { CollectionHolder } from "../collection-holder";

describe("CollectionHolder", () => {
  it("loads, refreshes with the last args and resets", async () => {
    const query = controlledQuery<TestItem[]>();
    const holder = new CollectionHolder<TestItem, string>({
      queryFn: query.fn,
      keyExtractor: keyOf,
    });

    const first = holder.load("a");

    expect(holder.isLoading).toBe(true);
    query.calls[0].resolve({ data: [item(1)] });
    expect(await first).toEqual({
      data: [item(1)],
      error: null,
      isCanceled: false,
    });
    expect(holder.args).toBe("a");

    const refresh = holder.refresh();

    expect(holder.isRefreshing).toBe(true);
    expect(query.calls[1].args[0]).toBe("a");
    query.calls[1].resolve({ data: null });
    await refresh;
    expect(holder.isEmpty).toBe(true);

    const next = holder.refresh("b");

    expect(query.calls[2].args[0]).toBe("b");
    query.calls[2].resolve({ data: [item(2)] });
    await next;

    holder.reset();
    expect(holder.items).toEqual([]);
    expect(holder.status).toBe(HolderStatus.Idle);
    expect(holder.args).toBeUndefined();
  });

  it("reset() discards a request in flight", async () => {
    const query = controlledQuery<TestItem[]>();
    const holder = new CollectionHolder<TestItem>({ queryFn: query.fn });

    const pending = holder.load();

    holder.reset();
    query.calls[0].resolve({ data: [item(1)] });
    await pending;

    expect(holder.items).toEqual([]);
    expect(holder.isIdle).toBe(true);
  });

  it("reports a missing queryFn as an error", async () => {
    const holder = new CollectionHolder<TestItem>();

    expect((await holder.load()).error?.message).toContain("queryFn");
    expect(holder.isError).toBe(true);
  });

  it("loads with a one-off request and an optional select", async () => {
    const holder = new CollectionHolder<TestItem>();

    await holder.fromApi(async () => ({ data: [item(1)] }));
    expect(holder.items).toEqual([item(1)]);

    const refresh = holder.fromApi(
      async () => ({ data: { items: [item(2)], total: 1 } }),
      page => page.items,
      { refresh: true },
    );

    expect(holder.isRefreshing).toBe(true);
    await refresh;
    expect(holder.items).toEqual([item(2)]);

    const plain = holder.fromApi(async () => ({ data: [item(3)] }), {
      refresh: true,
    });

    expect(holder.isRefreshing).toBe(true);
    await plain;

    await holder.fromApi(
      async () => ({ data: { items: [item(4)] } }),
      page => page.items,
    );
    expect(holder.items).toEqual([item(4)]);
  });
});
