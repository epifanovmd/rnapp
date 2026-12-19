import {
  controlledQuery,
  flush,
  item,
  keyOf,
  type TestItem,
} from "../../__tests__/holder-test-utils";
import { testRuntime } from "../../__tests__/test-runtime";
import { CollectionHolder } from "../../collection/collection-holder";
import { EntityHolder } from "../../entity/entity-holder";
import { FeedHolder } from "../../feed/feed-holder";
import { HolderStatus, type IApiResponse } from "../../holder.types";
import { InfiniteHolder } from "../../infinite/infinite-holder";
import { PagedHolder } from "../../paged/paged-holder";
import { BaseHolder } from "../base-holder";

class ProbeHolder extends BaseHolder {
  run(onSettle: () => void) {
    return this._request<number, number>(async () => ({ data: 1 }), {
      onStart: () => {
        this.status = HolderStatus.Loading;
      },
      onSuccess: data => data,
      onError: error => this._commit(HolderStatus.Error, error),
      onSettle,
      onCancel: () => this._restoreSettled(),
    });
  }
}

describe("request parameters are fixed at the start", () => {
  it("calls onSettle once even if it throws", async () => {
    const onSettle = testRuntime.fn(() => {
      throw new Error("boom");
    });
    const holder = new ProbeHolder();

    await holder.run(onSettle).catch(() => undefined);

    expect(onSettle).toHaveBeenCalledTimes(1);
  });

  it("settles the args of the finished request, not of one started meanwhile", async () => {
    const holder = new CollectionHolder<string, string>({
      queryFn: () => new Promise<IApiResponse<string[]>>(() => undefined),
    });

    holder.load("A");
    holder.cancel();
    await holder.fromApi(
      async () => ({ data: 1 }),
      () => {
        holder.load("B");

        return ["A"];
      },
    );
    holder.cancel();

    expect(holder.items).toEqual(["A"]);
    expect(holder.args).toBeUndefined();
  });
});

describe("an error with new parameters drops the data of the previous ones", () => {
  it("EntityHolder: new args clear, the same args keep", async () => {
    const holder = new EntityHolder<string, number>({
      queryFn: async id =>
        id === 1 ? { data: "one" } : { error: { message: "x" } },
    });

    await holder.load(1);
    await holder.load(2);
    expect(holder.data).toBeNull();
    expect(holder.isError).toBe(true);

    const same = new EntityHolder<string>({
      initialData: "cached",
      queryFn: async () => ({ error: { message: "offline" } }),
    });

    await same.refresh();
    expect(same.data).toBe("cached");
  });

  it("CollectionHolder clears items for new args", async () => {
    const holder = new CollectionHolder<TestItem, string>({
      queryFn: async q =>
        q === "a" ? { data: [item(1)] } : { error: { message: "x" } },
    });

    await holder.load("a");
    await holder.refresh();
    expect(holder.items).toEqual([item(1)]);

    await holder.load("b");
    expect(holder.items).toEqual([]);
  });

  it("PagedHolder clears items for another page, keeps them on a retry", async () => {
    const holder = new PagedHolder<TestItem>({
      pageSize: 1,
      queryFn: async ({ offset }) =>
        offset === 0
          ? { data: { items: [item(1)], total: 3 } }
          : { error: { message: "x" } },
    });

    await holder.load();
    await holder.nextPage();

    expect(holder.page).toBe(2);
    expect(holder.items).toEqual([]);
    expect(holder.totalCount).toBe(3);

    await holder.refresh();
    expect(holder.items).toEqual([]);
  });

  it("FeedHolder and InfiniteHolder clear the list and its cursor", async () => {
    const feedQuery = controlledQuery<{
      items: TestItem[];
      nextCursor: string | null;
    }>();
    const feed = new FeedHolder<TestItem, string>({
      queryFn: feedQuery.fn,
      keyExtractor: keyOf,
    });

    feed.load("A");
    feedQuery.calls[0].resolve({ data: { items: [item(1)], nextCursor: "c" } });
    await flush();
    expect(feed.canLoadMore).toBe(true);

    feed.load("B");
    feedQuery.calls[1].resolve({ error: { message: "x" } });
    await flush();

    expect(feed.items).toEqual([]);
    expect(feed.hasMore).toBe(false);
    expect(feed.canLoadMore).toBe(false);

    const infinite = new InfiniteHolder<TestItem>({
      pageSize: 1,
      queryFn: async () => ({ data: { items: [item(1)] } }),
    });

    await infinite.load();
    expect(infinite.canLoadMore).toBe(true);
  });

  it("InfiniteHolder clears the list and starts the next load from zero", async () => {
    const query = controlledQuery<{ items: TestItem[]; total?: number }>();
    const holder = new InfiniteHolder<TestItem, string>({
      queryFn: query.fn,
      pageSize: 1,
    });

    holder.load("A");
    query.calls[0].resolve({ data: { items: [item(1)], total: 5 } });
    await flush();
    holder.loadMore();
    query.calls[1].resolve({ data: { items: [item(2)], total: 5 } });
    await flush();

    holder.load("B");
    query.calls[2].resolve({ error: { message: "x" } });
    await flush();

    expect(holder.items).toEqual([]);
    expect(holder.hasMore).toBe(false);

    holder.refresh();
    expect(query.calls[3].args[0]).toEqual(
      expect.objectContaining({ offset: 0 }),
    );
    expect(query.calls[3].args[1]).toBe("B");
  });

  it("keeps the list on an error with the same args", async () => {
    const query = controlledQuery<{
      items: TestItem[];
      nextCursor: string | null;
    }>();
    const feed = new FeedHolder<TestItem, string>({ queryFn: query.fn });

    feed.load("A");
    query.calls[0].resolve({ data: { items: [item(1)], nextCursor: "c" } });
    await flush();
    feed.refresh();
    query.calls[1].resolve({ error: { message: "offline" } });
    await flush();

    expect(feed.items).toEqual([item(1)]);
    expect(feed.hasMore).toBe(true);
    expect(feed.canLoadMore).toBe(false);
    expect(feed.isError).toBe(true);
  });
});
