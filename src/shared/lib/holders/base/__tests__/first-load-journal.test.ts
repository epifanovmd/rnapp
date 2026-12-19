import {
  controlledQuery,
  flush,
  item,
  keyOf,
  type TestItem,
} from "../../__tests__/holder-test-utils";
import { FeedHolder } from "../../feed/feed-holder";
import { type ICursorPage, type IOffsetPage } from "../../holder.types";
import { InfiniteHolder } from "../../infinite/infinite-holder";

const offsetPage = (ids: number[], total = 10) => ({
  data: { items: ids.map(id => item(id)), total },
});

const infinite = () => {
  const query = controlledQuery<IOffsetPage<TestItem>>();
  const list = new InfiniteHolder<TestItem, string>({
    queryFn: query.fn,
    keyExtractor: keyOf,
    pageSize: 2,
  });
  const offsetOf = (index: number) =>
    (query.calls[index].args[0] as { offset: number }).offset;

  return { query, list, offsetOf };
};

describe("changes during the first page", () => {
  it("a removal and an update during loading apply to the response (4.3)", async () => {
    const { query, list } = infinite();

    list.load("A");
    list.prependItem(item(9));
    list.removeItem(9);
    list.updateItem(2, item(2, "event"));
    list.removeItem(3);
    query.calls[0].resolve(offsetPage([1, 2, 3]));
    await flush();

    // Удалённый во время загрузки не возвращается; замена события — поверх ответа.
    expect(list.items.map(value => value.name)).toEqual(["item-1", "event"]);
  });

  it("cancel back to other args drops their insert and restores the offset (4.4)", async () => {
    const { query, list, offsetOf } = infinite();

    list.load("A");
    query.calls[0].resolve(offsetPage([1]));
    await flush();

    list.load("B");
    list.prependItem(item(20));
    list.removeItem(1);
    list.cancel();

    expect(list.args).toBe("A");
    // Вставка сделана для B; удаление — факт о сущности, действует и в A.
    expect(list.items).toEqual([]);

    list.loadMore();
    expect(offsetOf(2)).toBe(0);
  });

  it("cancel with the same args keeps the changes in place", async () => {
    const { query, list, offsetOf } = infinite();

    list.load("A");
    query.calls[0].resolve(offsetPage([1, 2]));
    await flush();

    list.refresh();
    list.prependItem(item(0));
    list.cancel();

    expect(list.items.map(keyOf)).toEqual([0, 1, 2]);
    list.loadMore();
    expect(offsetOf(2)).toBe(3);
  });

  it("an insert stays with its args through a chain of loads", async () => {
    const { query, list } = infinite();

    list.load("A");
    query.calls[0].resolve(offsetPage([1]));
    await flush();

    list.load("B");
    list.prependItem(item(20));
    list.updateItem(20, item(20, "updated"));
    list.load("A");
    list.prependItem(item(10));
    query.calls[2].resolve(offsetPage([1]));
    await flush();

    expect(list.items.map(keyOf)).toEqual([10, 1]);
  });

  it("an error with other args drops the list but keeps their inserts; with the same args keeps it", async () => {
    const { query, list } = infinite();

    list.load("A");
    query.calls[0].resolve(offsetPage([1]));
    await flush();

    list.refresh();
    list.prependItem(item(0));
    query.calls[1].resolve({ error: { message: "x" } });
    await flush();
    expect(list.items.map(keyOf)).toEqual([0, 1]);

    list.load("B");
    list.prependItem(item(20));
    query.calls[2].resolve({ error: { message: "x" } });
    await flush();
    expect(list.items.map(keyOf)).toEqual([20]);
  });

  it("FeedHolder: cancel back to other args does not mix lists (4.4)", async () => {
    const query = controlledQuery<ICursorPage<string>>();
    const feed = new FeedHolder<string, string>({
      queryFn: query.fn,
      keyExtractor: value => value,
    });

    feed.load("A");
    query.calls[0].resolve({ data: { items: ["A1"], nextCursor: "c" } });
    await flush();

    feed.load("B");
    feed.prependItem("B2");
    feed.cancel();

    expect(feed.args).toBe("A");
    expect(feed.items).toEqual(["A1"]);
    expect(feed.hasMore).toBe(true);
  });

  it("without keyExtractor an update of a new DTO does not duplicate it (final-3 4.13)", async () => {
    const offsets: number[] = [];
    const list = new InfiniteHolder<{ id: number; v: number }>({
      queryFn: async ({ offset }) => {
        offsets.push(offset);

        return { data: { items: [{ id: 1, v: 0 }], total: 2 } };
      },
    });

    await list.load();

    const refreshing = list.refresh();

    list.updateItem(value => value.id === 1, { id: 1, v: 1 });
    await refreshing;
    expect(list.items).toEqual([{ id: 1, v: 0 }]);

    await list.loadMore();
    expect(offsets).toEqual([0, 0, 1]);
  });
});

describe("changes outside the first page and superseded paging", () => {
  it("missing keys outside loading change nothing; a function update is not logged", async () => {
    const { query, list } = infinite();

    list.removeItem(1);
    list.updateItem(1, item(1, "x"));

    list.load("A");
    list.updateItem(1, value => ({ ...value, name: "fn" }));
    query.calls[0].resolve(offsetPage([1]));
    await flush();

    expect(list.items.map(value => value.name)).toEqual(["item-1"]);
  });

  it("a load supersedes paging; a canceled paging keeps the list", async () => {
    const { query, list, offsetOf } = infinite();

    list.load("A");
    query.calls[0].resolve(offsetPage([1, 2]));
    await flush();

    list.loadMore();
    list.cancel();
    expect(list.loadMoreStatus).toBe("idle");

    list.loadMore();
    list.refresh();
    expect(list.isLoadingMore).toBe(false);
    query.calls[3].resolve(offsetPage([1, 2]));
    await flush();
    list.loadMore();
    expect(offsetOf(4)).toBe(2);
  });
});

describe("one rule for every outcome of the first page", () => {
  it("an error after A → B → A shows A without the insert of B (final-3 4.2)", async () => {
    const { query, list } = infinite();

    list.load("A");
    query.calls[0].resolve(offsetPage([1]));
    await flush();

    list.load("B");
    list.prependItem(item(20));
    list.load("A");
    query.calls[2].resolve({ error: { message: "fail" } });
    await flush();

    expect(list.args).toBe("A");
    expect(list.isError).toBe(true);
    expect(list.items.map(keyOf)).toEqual([1]);
  });

  it("an insert of other args does not replace a row with the same key (final-3 4.6)", async () => {
    const query = controlledQuery<ICursorPage<TestItem>>();
    const feed = new FeedHolder<TestItem, string>({
      queryFn: query.fn,
      keyExtractor: keyOf,
    });

    feed.load("A");
    feed.prependItem(item(1, "A-event"));
    feed.load("B");
    query.calls[1].resolve({
      data: { items: [item(1, "B")], nextCursor: null },
    });
    await flush();

    expect(feed.items.map(value => value.name)).toEqual(["B"]);
  });

  it("a key inserted again is the newest (final-3 4.14)", async () => {
    const { query, list } = infinite();

    list.load("A");
    query.calls[0].resolve(offsetPage([1, 2]));
    await flush();

    list.refresh();
    list.prependItem(item(3));
    list.removeItem(3);
    list.prependItem(item(4));
    list.prependItem(item(3));
    query.calls[1].resolve(offsetPage([1, 2]));
    await flush();

    expect(list.items.map(keyOf)).toEqual([3, 4, 1, 2]);
  });

  it("removals and updates of rows not shown yet apply to the next page", async () => {
    const { query, list, offsetOf } = infinite();

    list.load("A");
    query.calls[0].resolve(offsetPage([1, 2]));
    await flush();

    list.loadMore();
    list.removeItem(3);
    list.updateItem(4, item(4, "event"));
    query.calls[1].resolve(offsetPage([3, 4]));
    await flush();
    expect(list.items.map(value => value.name)).toEqual([
      "item-1",
      "item-2",
      "event",
    ]);

    list.loadMore();
    expect(offsetOf(2)).toBe(3);
    query.calls[2].resolve({ error: { message: "fail" } });
    await flush();
    list.removeItem(9);
    expect(list.isLoadMoreError).toBe(true);
  });

  it("events of superseded paging go to the first page", async () => {
    const { query, list } = infinite();

    list.load("A");
    query.calls[0].resolve(offsetPage([1, 2]));
    await flush();

    list.loadMore();
    list.removeItem(5);
    list.refresh();
    query.calls[2].resolve(offsetPage([5, 1, 2]));
    await flush();

    expect(list.items.map(keyOf)).toEqual([1, 2]);
  });
});

describe("events and a response assembled after them", () => {
  it("an event pushed out of the page is not put first; the offset stays exact", async () => {
    const { query, list, offsetOf } = infinite();

    list.load("A");
    list.prependItem(item(7));
    list.prependItem(item(8));
    list.prependItem(item(9));
    // Ответ собран после событий: в странице 9 и 8, а 7 — уже дальше.
    query.calls[0].resolve(offsetPage([9, 8]));
    await flush();

    expect(list.items.map(keyOf)).toEqual([9, 8]);
    list.loadMore();
    expect(offsetOf(1)).toBe(2);
  });
});
