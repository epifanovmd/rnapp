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

describe("live items during the first page", () => {
  it("FeedHolder keeps an event prepended while refreshing", async () => {
    const query = controlledQuery<ICursorPage<TestItem>>();
    const feed = new FeedHolder<TestItem>({
      queryFn: query.fn,
      keyExtractor: keyOf,
    });

    feed.load();
    query.calls[0].resolve({ data: { items: [item(1)], nextCursor: null } });
    await flush();

    feed.refresh();
    feed.prependIfNotExists(3, item(3));
    feed.prependIfNotExists(4, item(4));
    query.calls[1].resolve({
      data: { items: [item(2), item(1)], nextCursor: null },
    });
    await flush();

    expect(feed.items.map(keyOf)).toEqual([4, 3, 2, 1]);
  });

  it("does not duplicate an event the response already has; keeps it after an error", async () => {
    const query = controlledQuery<IOffsetPage<TestItem>>();
    const list = new InfiniteHolder<TestItem>({
      queryFn: query.fn,
      keyExtractor: keyOf,
    });

    list.load();
    list.prependItem(item(2));
    query.calls[0].resolve({ data: { items: [item(2), item(1)] } });
    await flush();
    expect(list.items.map(keyOf)).toEqual([2, 1]);

    list.refresh();
    list.prependItem(item(5));
    query.calls[1].resolve({ error: { message: "x" } });
    await flush();
    expect(list.items.map(keyOf)).toEqual([5, 2, 1]);

    list.refresh();
    list.prependItem(item(6));
    query.calls[2].resolve({ data: { items: [item(1)], total: 3 } });
    await flush();
    expect(list.items.map(keyOf)).toEqual([6, 1]);

    list.loadMore();
    expect(query.calls[3].args[0]).toEqual(
      expect.objectContaining({ offset: 2 }),
    );
  });

  it("without a key changes during loading are not carried over", async () => {
    const query = controlledQuery<IOffsetPage<TestItem>>();
    const list = new InfiniteHolder<TestItem>({ queryFn: query.fn });

    list.load();
    list.prependItem(item(9));
    query.calls[0].resolve({ data: { items: [item(1)] } });
    await flush();

    // Без ключа элемент не узнать в новом ответе: ответ — как есть.
    expect(list.items.map(keyOf)).toEqual([1]);
  });
});

describe("live items belong to their args", () => {
  it("events of a superseded load with other args are not restored", async () => {
    const query = controlledQuery<IOffsetPage<TestItem>>();
    const list = new InfiniteHolder<TestItem, string>({
      queryFn: query.fn,
      keyExtractor: keyOf,
    });

    list.load("a");
    list.prependItem(item(7));
    list.load("a");
    list.prependItem(item(8));
    list.load("b");
    query.calls[2].resolve({ data: { items: [item(1)] } });
    await flush();

    expect(list.items.map(keyOf)).toEqual([1]);

    list.load("b");
    list.prependItem(item(9));
    list.load("b");
    query.calls[4].resolve({ data: { items: [item(1)] } });
    await flush();

    expect(list.items.map(keyOf)).toEqual([9, 1]);
  });
});
