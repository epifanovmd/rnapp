import {
  controlledQuery,
  flush,
  item,
  keyOf,
  type TestItem,
} from "../../__tests__/holder-test-utils";
import { type ICursorPage } from "../../holder.types";
import { FeedHolder } from "../feed-holder";

describe("FeedHolder", () => {
  it("loads by an opaque cursor until it ends", async () => {
    const query = controlledQuery<ICursorPage<TestItem>>();
    const holder = new FeedHolder<TestItem, string>({
      queryFn: query.fn,
      keyExtractor: keyOf,
      pageSize: 2,
    });

    holder.load("filter");
    expect(query.calls[0].args[0]).toEqual(
      expect.objectContaining({ cursor: null }),
    );
    expect(query.calls[0].args[0]).toEqual(
      expect.objectContaining({ limit: 2 }),
    );
    expect(query.calls[0].args[1]).toBe("filter");
    query.calls[0].resolve({
      data: { items: [item(1), item(2)], nextCursor: "c1" },
    });
    await flush();
    expect(holder.hasMore).toBe(true);

    holder.loadMore();
    expect(query.calls[1].args[0]).toEqual(
      expect.objectContaining({ cursor: "c1" }),
    );
    query.calls[1].resolve({
      data: { items: [item(2), item(3)], nextCursor: null },
    });
    await flush();

    expect(holder.items.map(keyOf)).toEqual([1, 2, 3]);
    expect(holder.hasMore).toBe(false);
  });

  it("prepends live events without duplicates; reset clears the list", async () => {
    const holder = new FeedHolder<TestItem>({
      keyExtractor: keyOf,
      queryFn: async () => ({ data: { items: [item(1)], nextCursor: "c" } }),
    });

    await holder.load();
    holder.prependIfNotExists(1, item(1));
    holder.prependIfNotExists(2, item(2));
    expect(holder.items.map(keyOf)).toEqual([2, 1]);

    expect(holder.hasMore).toBe(true);

    holder.reset();
    expect(holder.items).toEqual([]);
    expect(holder.hasMore).toBe(false);
  });

  it("appends without a key and handles empty pages", async () => {
    const holder = new FeedHolder<TestItem>({
      queryFn: async ({ cursor }) => ({
        data: cursor === null ? { items: [item(1)], nextCursor: "c" } : null,
      }),
    });

    await holder.load();
    await holder.loadMore();
    expect(holder.items).toEqual([item(1)]);
    expect(holder.hasMore).toBe(false);

    const empty = new FeedHolder<TestItem>({
      queryFn: async ({ cursor }) =>
        cursor === null
          ? { data: { items: [item(1)], nextCursor: "c" } }
          : { data: { items: [item(1)], nextCursor: null } },
    });

    await empty.load();
    await empty.loadMore();
    expect(empty.items).toEqual([item(1), item(1)]);

    const nothing = new FeedHolder<TestItem>({
      queryFn: async () => ({ data: null }),
    });

    await nothing.load();
    expect(nothing.isEmpty).toBe(true);
  });

  it("reports a missing queryFn as an error", async () => {
    const holder = new FeedHolder<TestItem>();

    expect((await holder.load()).error?.message).toContain("queryFn");
  });
});
