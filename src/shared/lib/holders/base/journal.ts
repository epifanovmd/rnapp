import { type ItemChange } from "./item-changes";

/** Локальное изменение элемента во время запроса и аргументы, при которых сделано. */
export interface IJournalEntry<TItem, TArgs> {
  id: unknown;
  change: ItemChange<TItem>;
  args: TArgs | undefined;
}

/**
 * Итог изменений элемента за журнал. У вставки — номер последней в журнале и
 * признак повторной: ключ до неё удалён в этом же журнале, и ответ сервера мог
 * содержать прежнюю запись.
 */
type Effect<TItem> =
  | { kind: "remove" }
  | { kind: "update"; item: TItem }
  | { kind: "insert"; item: TItem; seq: number; isRepeat: boolean };

export interface IReplayJournal<TItem, TArgs> {
  /** Основа: ответ сервера или снимок списка. */
  base: readonly TItem[];
  /** Изменения в порядке появления. */
  entries: readonly IJournalEntry<TItem, TArgs>[];
  /** Аргументы списка: вставки других аргументов не применяются. */
  args: TArgs | undefined;
  /**
   * Найденная в основе неповторная вставка отсекает более ранние: порядок
   * вставок по основе неизвестен (у окна с сортировкой — известен).
   */
  cutsEarlier: boolean;
  idOf: (item: TItem) => unknown;
  isSameArgs: (left: TArgs | undefined, right: TArgs | undefined) => boolean;
  /**
   * Место вставленных (новые первыми) в оставшемся списке `list`; `base` —
   * основа целиком: её края — границы ответа.
   */
  place: (list: TItem[], inserted: TItem[], base: readonly TItem[]) => TItem[];
}

const effectsOf = <TItem, TArgs>(
  entries: readonly IJournalEntry<TItem, TArgs>[],
  target: TArgs | undefined,
  isSameArgs: (left: TArgs | undefined, right: TArgs | undefined) => boolean,
) => {
  const effects = new Map<unknown, Effect<TItem>>();
  const removed = new Set<unknown>();

  entries.forEach(({ id, change, args }, seq) => {
    const previous = effects.get(id);

    if (change.kind === "remove") {
      effects.set(id, change);
      removed.add(id);
    } else if (change.kind === "insert") {
      // Повторная доставка без удаления — та же вставка: место прежнее.
      if (isSameArgs(args, target))
        effects.set(
          id,
          previous?.kind === "insert"
            ? { ...previous, item: change.item }
            : {
                kind: "insert",
                item: change.item,
                seq,
                isRepeat: removed.has(id),
              },
        );
    } else if (previous?.kind === "insert")
      effects.set(id, { ...previous, item: change.item });
    else if (previous?.kind !== "remove")
      effects.set(id, { kind: "update", item: change.item });
  });

  return effects;
};

/**
 * Список после изменений журнала поверх основы. По элементу действует
 * последнее изменение: удаление и замена — для любых аргументов, вставка —
 * только своих. Вставка, которой нет в основе, и повторная (в основе могла быть
 * прежняя запись) встают на место новых — первыми по `place`. С `cutsEarlier`
 * найденная неповторная вставка показывает, что ответ собран после неё: более
 * ранние вставки уже учтены или ушли за пределы страницы.
 */
export const replayJournal = <TItem, TArgs>({
  base,
  entries,
  args,
  cutsEarlier,
  idOf,
  isSameArgs,
  place,
}: IReplayJournal<TItem, TArgs>): TItem[] => {
  const effects = effectsOf(entries, args, isSameArgs);

  if (effects.size === 0) return [...base];

  const present = new Set(base.map(idOf));
  let latest = -1;

  if (cutsEarlier)
    effects.forEach((effect, id) => {
      if (effect.kind === "insert" && !effect.isRepeat && present.has(id))
        latest = Math.max(latest, effect.seq);
    });

  // Вставка на место новой: после самой поздней найденной и не найденная
  // (повторная найденной не считается).
  const isPlaced = (effect: { seq: number; isRepeat: boolean }, id: unknown) =>
    effect.seq > latest && (effect.isRepeat || !present.has(id));
  const kept = base.flatMap(item => {
    const id = idOf(item);
    const effect = effects.get(id);

    if (!effect) return [item];
    if (effect.kind === "remove") return [];
    if (effect.kind === "insert" && isPlaced(effect, id)) return [];

    return [effect.item];
  });
  const inserted: { item: TItem; seq: number }[] = [];

  effects.forEach((effect, id) => {
    if (effect.kind === "insert" && isPlaced(effect, id)) inserted.push(effect);
  });
  inserted.sort((left, right) => right.seq - left.seq);

  return place(
    kept,
    inserted.map(({ item }) => item),
    base,
  );
};
