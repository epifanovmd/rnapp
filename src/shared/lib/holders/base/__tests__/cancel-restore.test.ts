import {
  controlledQuery,
  flush,
  item,
  keyOf,
  type TestItem,
} from "../../__tests__/holder-test-utils";
import { CollectionHolder } from "../../collection/collection-holder";
import { EntityHolder } from "../../entity/entity-holder";
import { FeedHolder } from "../../feed/feed-holder";
import {
  type ICursorPage,
  type IOffsetPage,
  type ITotalPage,
} from "../../holder.types";
import { InfiniteHolder } from "../../infinite/infinite-holder";
import { PagedHolder } from "../../paged/paged-holder";

describe("cancel restores the request parameters", () => {
  it("EntityHolder and CollectionHolder keep the args of the shown data", async () => {
    const entityQuery = controlledQuery<string>();
    const entity = new EntityHolder<string, number>({
      queryFn: entityQuery.fn,
    });

    entity.load(1);
    entityQuery.calls[0].resolve({ data: "one" });
    await flush();
    entity.load(2);
    entity.load(3);
    entity.cancel();

    expect(entity.args).toBe(1);
    entity.refresh();
    expect(entityQuery.calls[3].args[0]).toBe(1);

    const listQuery = controlledQuery<TestItem[]>();
    const list = new CollectionHolder<TestItem, string>({
      queryFn: listQuery.fn,
    });

    list.load("a");
    listQuery.calls[0].resolve({ data: [item(1)] });
    await flush();
    list.refresh("b");
    list.cancel();

    expect(list.args).toBe("a");
  });

  it("keeps the args of a failed load for a retry", async () => {
    const holder = new EntityHolder<string, number>({
      queryFn: async id =>
        id === 2 ? { error: { message: "bad" } } : { data: "ok" },
    });

    await holder.load(1);
    await holder.load(2);

    expect(holder.args).toBe(2);
  });

  it("PagedHolder restores the page, page size and args", async () => {
    const query = controlledQuery<ITotalPage<TestItem>>();
    const holder = new PagedHolder<TestItem, string>({
      queryFn: query.fn,
      pageSize: 1,
    });

    holder.load("a");
    query.calls[0].resolve({ data: { items: [item(1)], total: 5 } });
    await flush();

    holder.nextPage();
    holder.cancel();
    expect(holder.page).toBe(1);

    holder.setPageSize(3);
    holder.cancel();
    expect(holder.pageSize).toBe(1);

    holder.load("b");
    holder.cancel();
    expect(holder.args).toBe("a");

    holder.nextPage();
    expect(query.calls[4].args[0]).toEqual(
      expect.objectContaining({ offset: 1 }),
    );
    expect(query.calls[4].args[1]).toBe("a");
  });

  it("PagedHolder reloads on a page size change after the first goToPage", async () => {
    const holder = new PagedHolder<TestItem>({
      pageSize: 1,
      queryFn: async ({ offset, limit }) => ({
        data: { items: [item(offset + 1)], total: 5 * limit },
      }),
    });

    await holder.goToPage(2);
    const result = await holder.setPageSize(2);

    expect(result.isCanceled).toBe(false);
    expect(holder.page).toBe(1);
    expect(holder.items.map(keyOf)).toEqual([1]);
  });

  it("FeedHolder does not mix the cursor of one filter with another", async () => {
    const query = controlledQuery<ICursorPage<TestItem>>();
    const holder = new FeedHolder<TestItem, string>({
      queryFn: query.fn,
      keyExtractor: keyOf,
    });

    holder.load("A");
    query.calls[0].resolve({ data: { items: [item(1)], nextCursor: "cA" } });
    await flush();

    holder.load("B");
    holder.cancel();
    holder.loadMore();

    expect(query.calls[2].args[1]).toBe("A");
    expect(query.calls[2].args[0]).toEqual(
      expect.objectContaining({ cursor: "cA" }),
    );
  });

  it("does not load more after a failed first page", async () => {
    const query = controlledQuery<IOffsetPage<TestItem>>();
    const holder = new InfiniteHolder<TestItem, string>({
      queryFn: query.fn,
      pageSize: 1,
    });

    holder.load("A");
    query.calls[0].resolve({ data: { items: [item(1)] } });
    await flush();

    holder.load("B");
    query.calls[1].resolve({ error: { message: "bad" } });
    await flush();

    expect((await holder.loadMore()).isCanceled).toBe(true);
    expect(query.calls).toHaveLength(2);
  });
});

describe("deduplication inside a page", () => {
  it("drops repeated keys within the received page", async () => {
    const holder = new FeedHolder<TestItem>({
      keyExtractor: keyOf,
      queryFn: async ({ cursor }) => ({
        data: cursor
          ? { items: [item(1), item(2), item(2)], nextCursor: null }
          : { items: [item(1)], nextCursor: "c" },
      }),
    });

    await holder.load();
    await holder.loadMore();

    expect(holder.items.map(keyOf)).toEqual([1, 2]);
  });
});
