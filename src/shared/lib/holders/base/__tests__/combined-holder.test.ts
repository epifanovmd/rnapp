import { CollectionHolder } from "../../collection/collection-holder";
import { EntityHolder } from "../../entity/entity-holder";
import { MutationHolder } from "../../mutation/mutation-holder";
import { CombinedHolder } from "../combined-holder";

describe("CombinedHolder", () => {
  it("aggregates statuses and errors", async () => {
    const entity = new EntityHolder<number>({ initialData: 1 });
    const list = new CollectionHolder<number>({
      queryFn: async () => ({ error: { message: "list failed" } }),
    });
    const mutation = new MutationHolder();
    const combined = new CombinedHolder([entity, list, mutation]);

    expect(combined.isSuccess).toBe(false);
    expect(combined.firstError).toBeNull();

    entity.refresh();
    expect(combined.isRefreshing).toBe(true);
    expect(combined.isBusy).toBe(true);
    expect(combined.isLoading).toBe(false);
    entity.cancel();

    await list.load();
    expect(combined.isError).toBe(true);
    expect(combined.errors).toEqual([{ message: "list failed" }]);
    expect(combined.firstError).toEqual({ message: "list failed" });

    const plain = new CombinedHolder([
      { isLoading: true, isError: false, isSuccess: true, error: null },
    ]);

    expect(plain.isBusy).toBe(true);
    expect(plain.isRefreshing).toBe(false);
    expect(plain.isSuccess).toBe(true);
  });
});
