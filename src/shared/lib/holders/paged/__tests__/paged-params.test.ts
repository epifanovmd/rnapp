import {
  controlledQuery,
  deferred,
  flush,
  item,
  keyOf,
  type TestItem,
} from "../../__tests__/holder-test-utils";
import {
  HolderStatus,
  type IApiResponse,
  type ITotalPage,
} from "../../holder.types";
import { PagedHolder } from "../paged-holder";

describe("PagedHolder parameters", () => {
  it("does not apply an empty out-of-range page and cancels the redirect cleanly", async () => {
    const holder = new PagedHolder<TestItem>({
      initialPage: 3,
      pageSize: 1,
      queryFn: ({ offset }) =>
        offset === 2
          ? Promise.resolve({ data: { items: [], total: 2 } })
          : new Promise<IApiResponse<ITotalPage<TestItem>>>(() => undefined),
    });

    holder.load();
    await flush();

    expect(holder.page).toBe(2);
    expect(holder.isLoading).toBe(true);

    holder.cancel();

    expect(holder.status).toBe(HolderStatus.Idle);
    expect(holder.page).toBe(3);
    expect(holder.items).toEqual([]);
  });

  it("redirects to the last page and returns its result", async () => {
    const holder = new PagedHolder<TestItem>({
      initialPage: 3,
      pageSize: 1,
      queryFn: async ({ offset }) => ({
        data: { items: offset < 2 ? [item(offset + 1)] : [], total: 2 },
      }),
    });

    const result = await holder.load();

    expect(holder.page).toBe(2);
    expect(result.data?.map(keyOf)).toEqual([2]);
  });

  it("reloads on a page size change during the first request", async () => {
    const first = deferred<IApiResponse<ITotalPage<TestItem>>>();
    const query = controlledQuery<ITotalPage<TestItem>>();
    let calls = 0;
    const holder = new PagedHolder<TestItem>({
      pageSize: 2,
      queryFn: (page, args) =>
        ++calls === 1 ? first.promise : query.fn(page, args),
    });

    holder.goToPage(3);
    holder.setPageSize(5);

    expect(query.calls[0].args[0]).toEqual(
      expect.objectContaining({ limit: 5 }),
    );
    first.resolve({ data: { items: [item(5), item(6)], total: 10 } });
    query.calls[0].resolve({ data: { items: [item(1)], total: 10 } });
    await flush();

    expect(holder.page).toBe(1);
    expect(holder.pageSize).toBe(5);
    expect(holder.items.map(keyOf)).toEqual([1]);
  });

  it("remembers a page size set before the first load", async () => {
    const holder = new PagedHolder<TestItem>({
      initialPage: 3,
      pageSize: 2,
      queryFn: () =>
        new Promise<IApiResponse<ITotalPage<TestItem>>>(() => undefined),
    });

    await holder.setPageSize(5);
    holder.load();
    holder.cancel();

    expect(holder.page).toBe(1);
    expect(holder.pageSize).toBe(5);
  });

  it("drops the total of another search after its error, keeps it for another page", async () => {
    const holder = new PagedHolder<TestItem, string>({
      pageSize: 20,
      queryFn: async ({ offset }, query) =>
        query === "A" && offset === 0
          ? { data: { items: [item(1)], total: 140 } }
          : { error: { message: "x" } },
    });

    await holder.load("A");
    await holder.goToPage(2);
    expect(holder.totalCount).toBe(140);

    await holder.load("A");
    await holder.load("B");
    expect(holder.items).toEqual([]);
    expect(holder.totalCount).toBe(0);
    expect(holder.pageCount).toBe(1);
  });
});
