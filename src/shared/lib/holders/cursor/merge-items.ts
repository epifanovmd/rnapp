/** Объединение окна по ключу (новые версии заменяют прежние) с сортировкой. */
export const mergeItems = <TItem>(
  base: readonly TItem[],
  incoming: readonly TItem[],
  keyOf: (item: TItem) => string,
  sort: (left: TItem, right: TItem) => number,
): TItem[] => {
  const byKey = new Map(base.map(item => [keyOf(item), item]));

  incoming.forEach(item => byKey.set(keyOf(item), item));

  return Array.from(byKey.values()).sort(sort);
};
