/** Изменение элемента списка: вставка, замена или удаление. */
export type ItemChange<TItem> =
  { kind: "insert" | "update"; item: TItem } | { kind: "remove" };

/**
 * Изменения от `prev` к `next` по идентичности элемента (ключ или сам элемент).
 * Повтор идентичности учитывается один раз.
 */
export const diffItems = <TItem>(
  prev: readonly TItem[],
  next: readonly TItem[],
  idOf: (item: TItem) => unknown,
): Map<unknown, ItemChange<TItem>> => {
  const before = new Map<unknown, TItem>();

  prev.forEach(item => {
    const id = idOf(item);

    if (!before.has(id)) before.set(id, item);
  });

  const changes = new Map<unknown, ItemChange<TItem>>();
  const seen = new Set<unknown>();

  next.forEach(item => {
    const id = idOf(item);

    if (seen.has(id)) return;
    seen.add(id);

    if (!before.has(id)) changes.set(id, { kind: "insert", item });
    else if (before.get(id) !== item) changes.set(id, { kind: "update", item });
  });

  before.forEach((_, id) => {
    if (!seen.has(id)) changes.set(id, { kind: "remove" });
  });

  return changes;
};
