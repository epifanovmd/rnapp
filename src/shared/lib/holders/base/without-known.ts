import { type ItemKey } from "../holder.types";

/**
 * Новые элементы без уже показанных и без повторов внутри самой порции —
 * один ключ встречается в списке один раз.
 */
export const withoutKnown = <TItem>(
  existing: readonly TItem[],
  incoming: readonly TItem[],
  keyOf: (item: TItem) => ItemKey,
): TItem[] => {
  const known = new Set(existing.map(keyOf));

  return incoming.filter(item => {
    const key = keyOf(item);

    if (known.has(key)) return false;
    known.add(key);

    return true;
  });
};
