import {
  controlledQuery,
  flush,
  item,
  keyOf,
  type TestItem,
} from "../../__tests__/holder-test-utils";
import { type IOffsetContext, type ITotalPage } from "../../holder.types";
import { PagedHolder } from "../paged-holder";

/** Сервер с `total` элементами, `1..total`. */
const server = (initialTotal: number) => {
  const source = {
    total: initialTotal,
    queryFn: async ({ offset, limit }: IOffsetContext) => {
      const { total } = source;
      const items = Array.from(
        { length: Math.max(0, Math.min(limit, total - offset)) },
        (_, index) => item(offset + index + 1),
      );
      const page: ITotalPage<TestItem> = { items, total };

      return { data: page };
    },
  };

  return source;
};

describe("PagedHolder", () => {
  it("has defaults before the first load", () => {
    const holder = new PagedHolder<TestItem>();

    expect(holder.page).toBe(1);
    expect(holder.pageSize).toBe(20);
    expect(holder.pageCount).toBe(1);
    expect(holder.hasNextPage).toBe(false);
    expect(holder.hasPrevPage).toBe(false);
    expect(holder.offset).toBe(0);
    expect(holder.args).toBeUndefined();
  });

  it("loads pages and navigates", async () => {
    const holder = new PagedHolder<TestItem>({
      ...server(25),
      pageSize: 10,
    });

    await holder.load();
    expect(holder.items.map(keyOf)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(holder.totalCount).toBe(25);
    expect(holder.pageCount).toBe(3);

    await holder.nextPage();
    expect(holder.page).toBe(2);
    expect(holder.offset).toBe(10);
    expect(holder.hasPrevPage).toBe(true);

    await holder.goToPage(99);
    expect(holder.page).toBe(3);
    expect(holder.items.map(keyOf)).toEqual([21, 22, 23, 24, 25]);

    await holder.prevPage();
    expect(holder.page).toBe(2);

    await holder.goToPage(-5);
    expect(holder.page).toBe(1);
  });

  it("restores an initial page and keeps it for the same args", async () => {
    const query = controlledQuery<ITotalPage<TestItem>>();
    const holder = new PagedHolder<TestItem, string>({
      queryFn: query.fn,
      pageSize: 10,
      initialPage: 3,
    });

    holder.load("a");
    expect(query.calls[0].args[0]).toEqual(
      expect.objectContaining({ offset: 20 }),
    );
    expect(query.calls[0].args[1]).toBe("a");
    query.calls[0].resolve({ data: { items: [item(21)], total: 30 } });
    await flush();

    holder.load("a");
    expect(holder.page).toBe(3);

    holder.load("b");
    expect(holder.page).toBe(1);
    expect(holder.args).toBe("b");
  });

  it("goes to a page beyond the known count before the first load", async () => {
    const holder = new PagedHolder<TestItem>({ ...server(50), pageSize: 10 });

    await holder.goToPage(4);

    expect(holder.page).toBe(4);
    expect(holder.items[0]).toEqual(item(31));
  });

  it("steps back when the current page became empty", async () => {
    const source = server(25);
    const holder = new PagedHolder<TestItem>({
      queryFn: page => source.queryFn(page),
      pageSize: 10,
    });

    await holder.goToPage(3);
    source.total = 15;
    const result = await holder.refresh();

    expect(holder.page).toBe(2);
    expect(result.data?.map(keyOf)).toEqual([11, 12, 13, 14, 15]);

    source.total = 0;
    await holder.load();
    expect(holder.page).toBe(1);
    expect(holder.isEmpty).toBe(true);
  });

  it("treats an empty response as an empty page", async () => {
    const holder = new PagedHolder<TestItem>({
      queryFn: async () => ({ data: null }),
    });

    await holder.load();

    expect(holder.isEmpty).toBe(true);
    expect(holder.totalCount).toBe(0);
  });

  it("refreshes in background and changes the page size", async () => {
    const query = controlledQuery<ITotalPage<TestItem>>();
    const holder = new PagedHolder<TestItem>({
      queryFn: query.fn,
      pageSize: 2,
    });

    expect((await holder.setPageSize(5)).isCanceled).toBe(true);
    expect(query.calls).toHaveLength(0);

    holder.load();
    query.calls[0].resolve({ data: { items: [item(1)], total: 1 } });
    await flush();

    holder.refresh();
    expect(holder.isRefreshing).toBe(true);

    holder.goToPage(1, { refresh: true });
    expect(holder.isRefreshing).toBe(true);

    holder.setPageSize(10);
    expect(holder.page).toBe(1);
    expect(query.calls[3].args[0]).toEqual(
      expect.objectContaining({ limit: 10 }),
    );
  });

  it("tracks total count on local changes", () => {
    const holder = new PagedHolder<TestItem>({ keyExtractor: keyOf });

    holder.setItems([item(1), item(2)], 10);
    holder.prependItem(item(0));
    holder.appendItem(item(3));
    expect(holder.totalCount).toBe(12);

    holder.removeItem(0);
    holder.removeItem(9);
    expect(holder.totalCount).toBe(11);

    holder.setItems([item(1)], 0);
    holder.removeItem(1);
    expect(holder.totalCount).toBe(0);
  });

  it("reset() discards a request in flight", async () => {
    const query = controlledQuery<ITotalPage<TestItem>>();
    const holder = new PagedHolder<TestItem, string>({ queryFn: query.fn });

    const pending = holder.load("a");

    holder.reset();
    query.calls[0].resolve({ data: { items: [item(1)], total: 1 } });
    await pending;

    expect(holder.items).toEqual([]);
    expect(holder.isIdle).toBe(true);
    expect(holder.args).toBeUndefined();
  });

  it("reports a missing queryFn as an error", async () => {
    const holder = new PagedHolder<TestItem>();

    expect((await holder.load()).error?.message).toContain("queryFn");
  });
});
