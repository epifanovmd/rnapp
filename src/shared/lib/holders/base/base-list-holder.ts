import { action, computed, makeObservable, observable } from "mobx";

import {
  type IHolderError,
  type IListHolderOptions,
  type ItemKey,
  type ItemMatcher,
} from "../holder.types";
import { BaseHolder } from "./base-holder";
import { type ItemChange } from "./item-changes";
import { shareItems } from "./structural-sharing";

/** Новый элемент или функция от прежнего. */
export type ItemUpdate<TItem> = TItem | ((item: TItem) => TItem);

const applyUpdate = <TItem>(item: TItem, update: ItemUpdate<TItem>): TItem =>
  typeof update === "function"
    ? (update as (item: TItem) => TItem)(item)
    : update;

/**
 * Основа холдеров-списков. `items` — `observable.ref`: список заменяется целиком,
 * DTO не превращаются в observable. Изменения без эффекта не заменяют массив.
 */
export abstract class BaseListHolder<
  TItem,
  TError extends IHolderError = IHolderError,
> extends BaseHolder<TError> {
  items: TItem[] = [];

  protected readonly _keyExtractor?: (item: TItem) => ItemKey;

  private readonly _structuralSharing: boolean;

  constructor(options: IListHolderOptions<TItem> = {}) {
    super();
    this._keyExtractor = options.keyExtractor;
    this._structuralSharing = options.structuralSharing ?? true;

    makeObservable<this, "_indexByKey" | "_writeLocal">(this, {
      items: observable.ref,

      isEmpty: computed,
      count: computed,
      _indexByKey: computed({ keepAlive: true }),

      prependItem: action.bound,
      appendItem: action.bound,
      prependIfNotExists: action.bound,
      appendIfNotExists: action.bound,
      removeItem: action.bound,
      updateItem: action.bound,
      updateItems: action.bound,
      upsertItem: action.bound,
      _writeLocal: action.bound,
    });
  }

  /** Загружено, и список пуст. */
  get isEmpty() {
    return this.isSuccess && this.items.length === 0;
  }

  get count() {
    return this.items.length;
  }

  /** Позиция элемента по ключу; пересчитывается при замене списка. */
  private get _indexByKey(): Map<ItemKey, number> {
    const index = new Map<ItemKey, number>();
    const keyOf = this._requireKeyExtractor();

    this.items.forEach((item, position) => {
      if (!index.has(keyOf(item))) index.set(keyOf(item), position);
    });

    return index;
  }

  get(matcher: ItemMatcher<TItem>): TItem | undefined {
    const position = this._positionOf(matcher);

    return position === -1 ? undefined : this.items[position];
  }

  exists(matcher: ItemMatcher<TItem>): boolean {
    return this._positionOf(matcher) !== -1;
  }

  prependItem(item: TItem) {
    this._writeLocal([item, ...this.items], 1);
  }

  appendItem(item: TItem) {
    this._writeLocal([...this.items, item], 1);
  }

  /** Добавляет в начало, если элемента ещё нет (например, событие из сокета). */
  prependIfNotExists(matcher: ItemMatcher<TItem>, item: TItem) {
    if (!this.exists(matcher)) this.prependItem(item);
  }

  appendIfNotExists(matcher: ItemMatcher<TItem>, item: TItem) {
    if (!this.exists(matcher)) this.appendItem(item);
  }

  removeItem(matcher: ItemMatcher<TItem>) {
    if (this._isMissingKey(matcher)) {
      this._onMissingKey(matcher, { kind: "remove" });

      return;
    }

    const match = this._toPredicate(matcher);
    const next = this.items.filter(item => !match(item));
    const removed = this.items.length - next.length;

    if (removed > 0) this._writeLocal(next, -removed);
  }

  /** Заменяет найденные элементы; ничего не найдено — список не меняется. */
  updateItem(matcher: ItemMatcher<TItem>, update: ItemUpdate<TItem>) {
    if (this._isMissingKey(matcher)) {
      // Функцию применить не к чему; новое значение — известно.
      if (typeof update !== "function")
        this._onMissingKey(matcher, { kind: "update", item: update });

      return;
    }

    const match = this._toPredicate(matcher);

    this.updateItems(item => (match(item) ? applyUpdate(item, update) : item));
  }

  /**
   * Обновление многих элементов одним действием: `updater` возвращает новый
   * элемент или тот же. Массив заменяется, только если что-то изменилось.
   */
  updateItems(updater: (item: TItem) => TItem) {
    let changed = false;
    const next = this.items.map(item => {
      const updated = updater(item);

      if (updated !== item) changed = true;

      return updated;
    });

    if (changed) this._writeLocal(next, 0);
  }

  /** Обновляет найденный элемент или добавляет в конец. */
  upsertItem(matcher: ItemMatcher<TItem>, item: TItem) {
    if (this.exists(matcher)) this.updateItem(matcher, item);
    else this.appendItem(item);
  }

  /**
   * Запись списка локальным изменением (правка, событие). `delta` —
   * сколько элементов добавлено (отрицательное — удалено) для счётчиков подкласса.
   */
  protected _writeLocal(items: TItem[], delta: number) {
    const prev = this.items;

    this._applyItems(items);
    if (delta !== 0) this._onCountChanged(delta);
    // Изменение — и то, что не меняет показанного: ответ идущего запроса мог
    // быть собран до него и вернул бы прежние данные.
    this._onLocalChange(prev, items);
  }

  /** Локальное изменение списка — для журнала изменений подкласса. */
  protected _onLocalChange(_prev: readonly TItem[], _next: readonly TItem[]) {}

  /**
   * Удаление или замена по ключу, которого нет в списке (событие о ещё не
   * показанном элементе), — для журнала изменений подкласса.
   */
  protected _onMissingKey(_key: ItemKey, _change: ItemChange<TItem>) {}

  /** Число элементов изменилось локально (не загрузкой). */
  protected _onCountChanged(_delta: number) {}

  /** Запись данных (ответ, правка) с сохранением ссылок на неизменившиеся. */
  protected _applyItems(items: TItem[]) {
    this.items = this._structuralSharing
      ? shareItems(this.items, items, this._keyExtractor)
      : items;
  }

  /** Запись списка как есть (сброс, восстановление, перенос журнала). */
  protected _replaceItems(items: TItem[]) {
    this.items = items;
  }

  protected _requireKeyExtractor(): (item: TItem) => ItemKey {
    if (!this._keyExtractor) {
      throw new Error(
        `[${this.constructor.name}] keyExtractor is required for key lookups.`,
      );
    }

    return this._keyExtractor;
  }

  protected _toPredicate(
    matcher: ItemMatcher<TItem>,
  ): (item: TItem) => boolean {
    if (typeof matcher === "function") return matcher;

    const keyOf = this._requireKeyExtractor();

    return item => keyOf(item) === matcher;
  }

  /** Ключа нет в списке — проход по элементам не нужен (по индексу, O(1)). */
  private _isMissingKey(matcher: ItemMatcher<TItem>): matcher is ItemKey {
    return typeof matcher !== "function" && this._positionOf(matcher) === -1;
  }

  private _positionOf(matcher: ItemMatcher<TItem>): number {
    if (typeof matcher === "function") return this.items.findIndex(matcher);

    return this._indexByKey.get(matcher) ?? -1;
  }
}
