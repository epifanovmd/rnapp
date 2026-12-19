import { item, keyOf, type TestItem } from "../../__tests__/holder-test-utils";
import { CollectionHolder } from "../../collection/collection-holder";

const filled = () => {
  const holder = new CollectionHolder<TestItem>({ keyExtractor: keyOf });

  holder.setItems([item(1), item(2), item(3)]);

  return holder;
};

describe("BaseListHolder", () => {
  it("finds items by key and by predicate", () => {
    const holder = filled();

    expect(holder.get(2)).toEqual(item(2));
    expect(holder.get(value => value.id === 3)).toEqual(item(3));
    expect(holder.get(9)).toBeUndefined();
    expect(holder.get(() => false)).toBeUndefined();
    expect(holder.exists(1)).toBe(true);
    expect(holder.exists(9)).toBe(false);
    expect(holder.count).toBe(3);
    expect(holder.isEmpty).toBe(false);
  });

  it("indexes the first item for a duplicated key", () => {
    const holder = new CollectionHolder<TestItem>({ keyExtractor: keyOf });

    holder.setItems([item(1, "first"), item(1, "second")]);

    expect(holder.get(1)?.name).toBe("first");
  });

  it("updates by value or updater and keeps the array when nothing matched", () => {
    const holder = filled();
    const before = holder.items;

    holder.updateItem(9, item(9));
    holder.updateItem(
      () => false,
      value => value,
    );
    expect(holder.items).toBe(before);

    holder.updateItem(1, value => ({ ...value, name: "patched" }));
    holder.updateItem(value => value.id === 2, item(2, "replaced"));

    expect(holder.items.map(value => value.name)).toEqual([
      "patched",
      "replaced",
      "item-3",
    ]);
  });

  it("removes, upserts and adds without duplicates", () => {
    const holder = filled();

    holder.removeItem(value => value.id === 1);
    holder.upsertItem(2, item(2, "upserted"));
    holder.upsertItem(4, item(4));
    holder.appendIfNotExists(4, item(4, "dup"));
    holder.appendIfNotExists(5, item(5));
    holder.prependIfNotExists(5, item(5, "dup"));
    holder.prependIfNotExists(0, item(0));

    expect(holder.items.map(value => `${value.id}:${value.name}`)).toEqual([
      "0:item-0",
      "2:upserted",
      "3:item-3",
      "4:item-4",
      "5:item-5",
    ]);
  });

  it("requires keyExtractor for key lookups", () => {
    const holder = new CollectionHolder<TestItem>();

    holder.setItems([item(1)]);

    expect(holder.exists(value => value.id === 1)).toBe(true);
    expect(() => holder.get(1)).toThrow("keyExtractor is required");
    expect(() => holder.removeItem(1)).toThrow("keyExtractor is required");
  });
});
