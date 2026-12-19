import {
  controlledQuery,
  flush,
  item,
  keyOf,
  type TestItem,
} from "../../__tests__/holder-test-utils";
import { EntityHolder } from "../../entity/entity-holder";
import { HolderStatus, type ITotalPage } from "../../holder.types";
import { PagedHolder } from "../../paged/paged-holder";

describe("manual data during a request", () => {
  it("updateData changes the shown data only", async () => {
    const query = controlledQuery<{ id: string; name?: string }>();
    const holder = new EntityHolder<{ id: string; name?: string }, string>({
      queryFn: query.fn,
    });

    holder.load("A");
    query.calls[0].resolve({ data: { id: "A" } });
    await flush();

    holder.load("B");
    holder.updateData(user => ({ ...user, name: "new" }));
    expect(holder.isLoading).toBe(true);

    holder.cancel();
    expect(holder.status).toBe(HolderStatus.Success);
    expect(holder.args).toBe("A");
    expect(holder.data).toEqual({ id: "A", name: "new" });

    holder.load("B");
    query.calls[2].resolve({ error: { message: "x" } });
    await flush();
    expect(holder.data).toBeNull();
  });

  it("PagedHolder.setItems belongs to the current page", async () => {
    const query = controlledQuery<ITotalPage<TestItem>>();
    const holder = new PagedHolder<TestItem>({
      pageSize: 1,
      queryFn: query.fn,
    });

    holder.load();
    query.calls[0].resolve({ data: { items: [item(1)], total: 2 } });
    await flush();

    holder.goToPage(2);
    holder.setItems([item(2)], 2);
    holder.cancel();

    expect(holder.page).toBe(2);
    expect(holder.items.map(keyOf)).toEqual([2]);
  });
});
