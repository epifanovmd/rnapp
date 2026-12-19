import { diffItems, type ItemChange } from "./item-changes";
import {
  type IJournalEntry,
  type IReplayJournal,
  replayJournal,
} from "./journal";

/** Место вставок журнала в списке: решение холдера, а не журнала. */
export type InsertPlacement<TItem> = Pick<
  IReplayJournal<TItem, unknown>,
  "cutsEarlier" | "place"
>;

/**
 * Запись изменений списка во время запроса данных и их перенос на итог
 * запроса (`replayJournal`). Запись идёт между `start()` и `stop()` и только
 * с ключом элемента: без ключа элемент не узнать в новом ответе.
 */
export class ChangeJournal<TItem, TArgs> {
  private _entries: IJournalEntry<TItem, TArgs>[] | null = null;
  private readonly _idOf?: (item: TItem) => unknown;
  private readonly _isSameArgs: (
    left: TArgs | undefined,
    right: TArgs | undefined,
  ) => boolean;

  constructor(
    idOf: ((item: TItem) => unknown) | undefined,
    isSameArgs: (left: TArgs | undefined, right: TArgs | undefined) => boolean,
  ) {
    this._idOf = idOf;
    this._isSameArgs = isSameArgs;
  }

  /** Место в журнале для снимка, сделанного сейчас. */
  get end(): number {
    return this._entries?.length ?? 0;
  }

  /** Начать запись; уже идущая продолжается. */
  start() {
    if (this._idOf) this._entries ??= [];
  }

  stop() {
    this._entries = null;
  }

  record(id: unknown, change: ItemChange<TItem>, args: TArgs | undefined) {
    this._entries?.push({ id, change, args });
  }

  recordInsert(item: TItem, args: TArgs | undefined) {
    if (this._entries && this._idOf)
      this.record(this._idOf(item), { kind: "insert", item }, args);
  }

  /** Изменения списка `prev` → `next` по ключам. */
  recordDiff(
    prev: readonly TItem[],
    next: readonly TItem[],
    args: TArgs | undefined,
  ) {
    if (!this._entries || !this._idOf) return;

    diffItems(prev, next, this._idOf).forEach((change, id) =>
      this.record(id, change, args),
    );
  }

  /**
   * Журнал с места `from` — к основе `base` для аргументов `args`; `null` —
   * переносить нечего.
   */
  replay(
    base: readonly TItem[],
    from: number,
    args: TArgs | undefined,
    placement: InsertPlacement<TItem>,
  ): TItem[] | null {
    const entries = this._entries?.slice(from) ?? [];

    if (entries.length === 0 || !this._idOf) return null;

    return replayJournal({
      base,
      entries,
      args,
      cutsEarlier: placement.cutsEarlier,
      idOf: this._idOf,
      isSameArgs: this._isSameArgs,
      place: placement.place,
    });
  }
}
