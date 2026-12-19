import {
  cancelResponse,
  controlledQuery,
  flush,
  item,
  keyOf,
  type TestItem,
} from "../../__tests__/holder-test-utils";
import { type IOffsetPage, RequestStatus } from "../../holder.types";
import { InfiniteHolder } from "../infinite-holder";

const range = (from: number, count: number) =>
  Array.from({ length: count }, (_, index) => item(from + index));

describe("InfiniteHolder", () => {
  it("loads pages until the total is reached", async () => {
    const holder = new InfiniteHolder<TestItem>({
      pageSize: 2,
      queryFn: async ({ offset, limit }) => ({
        data: {
          items: range(offset + 1, Math.min(limit, 3 - offset)),
          total: 3,
        },
      }),
    });

    expect(holder.hasMore).toBe(false);
    await holder.load();
    expect(holder.hasMore).toBe(true);
    expect(holder.args).toBeUndefined();

    const more = await holder.loadMore();

    expect(more.data).toEqual([item(3)]);
    expect(holder.items.map(keyOf)).toEqual([1, 2, 3]);
    expect(holder.hasMore).toBe(false);
    expect(holder.loadMoreStatus).toBe(RequestStatus.Success);
    expect((await holder.loadMore()).isCanceled).toBe(true);
  });

  it("detects the end by a short page without total", async () => {
    const holder = new InfiniteHolder<TestItem>({
      pageSize: 2,
      queryFn: async ({ offset }) => ({
        data: { items: offset === 0 ? range(1, 2) : range(3, 1) },
      }),
    });

    await holder.load();
    expect(holder.hasMore).toBe(true);
    await holder.loadMore();
    expect(holder.hasMore).toBe(false);
  });

  it("does not duplicate items and advances by server items", async () => {
    const query = controlledQuery<IOffsetPage<TestItem>>();
    const holder = new InfiniteHolder<TestItem>({
      queryFn: query.fn,
      keyExtractor: keyOf,
      pageSize: 2,
    });

    holder.load();
    query.calls[0].resolve({ data: { items: range(1, 2) } });
    await flush();

    holder.loadMore();
    expect(query.calls[1].args[0]).toEqual(
      expect.objectContaining({ offset: 2 }),
    );
    query.calls[1].resolve({ data: { items: [item(2), item(3)] } });
    await flush();

    expect(holder.items.map(keyOf)).toEqual([1, 2, 3]);

    holder.loadMore();
    expect(query.calls[2].args[0]).toEqual(
      expect.objectContaining({ offset: 4 }),
    );
  });

  it("shifts the offset on local inserts and removals", async () => {
    const query = controlledQuery<IOffsetPage<TestItem>>();
    const holder = new InfiniteHolder<TestItem>({
      queryFn: query.fn,
      keyExtractor: keyOf,
      pageSize: 2,
    });

    holder.load();
    query.calls[0].resolve({ data: { items: range(1, 2), total: 10 } });
    await flush();

    holder.prependItem(item(0));
    holder.removeItem(1);
    holder.removeItem(2);
    holder.appendItem(item(5));

    holder.loadMore();
    expect(query.calls[1].args[0]).toEqual(
      expect.objectContaining({ offset: 2 }),
    );
  });

  it("keeps the offset at zero and the total unknown on removals", async () => {
    const holder = new InfiniteHolder<TestItem>({ keyExtractor: keyOf });

    holder.appendItem(item(1));
    holder.removeItem(1);
    holder.removeItem(value => value.id === 1);

    expect(holder.items).toEqual([]);
  });

  it("keeps loaded items on a load-more error", async () => {
    const holder = new InfiniteHolder<TestItem>({
      pageSize: 1,
      queryFn: async ({ offset }) =>
        offset === 0
          ? { data: { items: [item(1)] } }
          : { error: { message: "more failed" } },
    });

    await holder.load();
    await holder.loadMore();

    expect(holder.items).toEqual([item(1)]);
    expect(holder.isSuccess).toBe(true);
    expect(holder.isLoadMoreError).toBe(true);
    expect(holder.loadMoreError).toEqual({ message: "more failed" });
  });

  it("cancels load-more on a canceled response and on a new load", async () => {
    const query = controlledQuery<IOffsetPage<TestItem>>();
    const holder = new InfiniteHolder<TestItem>({
      queryFn: query.fn,
      pageSize: 1,
    });

    holder.load();
    query.calls[0].resolve({ data: { items: [item(1)] } });
    await flush();

    const more = holder.loadMore();

    expect(holder.isLoadingMore).toBe(true);
    query.calls[1].resolve(cancelResponse);
    expect((await more).isCanceled).toBe(true);
    expect(holder.loadMoreStatus).toBe(RequestStatus.Idle);

    holder.loadMore();
    expect((await holder.loadMore()).isCanceled).toBe(true);

    const reload = holder.refresh();

    expect(holder.isRefreshing).toBe(true);
    expect(holder.loadMoreStatus).toBe(RequestStatus.Idle);
    expect(query.calls[2].signal.aborted).toBe(true);
    expect(query.calls[3].args[0]).toEqual(
      expect.objectContaining({ offset: 0 }),
    );

    query.calls[3].resolve({ data: null });
    await reload;
    expect(holder.items).toEqual([]);
    expect(holder.hasMore).toBe(false);
  });

  it("keeps the offset when the first page is canceled", async () => {
    const query = controlledQuery<IOffsetPage<TestItem>>();
    const holder = new InfiniteHolder<TestItem>({
      queryFn: query.fn,
      pageSize: 1,
    });

    holder.load();
    query.calls[0].resolve({ data: { items: [item(1)] } });
    await flush();

    holder.load();
    holder.cancel();

    holder.loadMore();
    expect(query.calls[2].args[0]).toEqual(
      expect.objectContaining({ offset: 1 }),
    );
  });

  it("refreshes with new args and resets", async () => {
    const query = controlledQuery<IOffsetPage<TestItem>>();
    const holder = new InfiniteHolder<TestItem, string>({ queryFn: query.fn });

    holder.refresh("x");
    expect(holder.isLoading).toBe(true);
    expect(query.calls[0].args[1]).toBe("x");

    holder.reset();
    expect(holder.isIdle).toBe(true);
    expect(holder.args).toBeUndefined();
    expect(query.calls[0].signal.aborted).toBe(true);
  });

  it("treats an empty next page as the end", async () => {
    const holder = new InfiniteHolder<TestItem>({
      pageSize: 1,
      queryFn: async ({ offset }) => ({
        data: offset === 0 ? { items: [item(1)] } : null,
      }),
    });

    await holder.load();
    await holder.loadMore();

    expect(holder.hasMore).toBe(false);
    expect(holder.items).toEqual([item(1)]);
  });

  it("reports a missing queryFn as an error", async () => {
    const holder = new InfiniteHolder<TestItem>();

    expect((await holder.load()).error?.message).toContain("queryFn");
  });
});
