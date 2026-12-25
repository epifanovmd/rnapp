import { isEqual } from "lodash";

import { type ItemKey } from "../holder.types";

/** Прежнее значение, если новое равно ему по содержимому, иначе новое. */
export const shareValue = <T>(prev: T, next: T): T =>
  isEqual(prev, next) ? prev : next;

/**
 * Новый список с прежними ссылками на неизменившиеся элементы; не изменилось
 * ничего — прежний список. Элементы сопоставляются по ключу, без него — по месту.
 */
export const shareItems = <TItem>(
  prev: TItem[],
  next: TItem[],
  keyOf?: (item: TItem) => ItemKey,
): TItem[] => {
  const byKey = keyOf && new Map(prev.map(item => [keyOf(item), item]));
  const items = next.map((item, index) => {
    const known = byKey ? byKey.get(keyOf(item)) : prev[index];

    return known === undefined ? item : shareValue(known, item);
  });

  // Сохранять нечего — записанный массив как есть, без копии.
  if (items.every((item, index) => item === next[index])) {
    return prev.length === 0 && next.length === 0 ? prev : next;
  }

  const isUnchanged =
    items.length === prev.length &&
    items.every((item, index) => item === prev[index]);

  return isUnchanged ? prev : items;
};
