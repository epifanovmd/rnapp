import { action, comparer, computed, makeObservable } from "mobx";

import { type FilterValues, type IFilter } from "./filter.types";

/**
 * Набор фильтров по ключам — сам фильтр со значением-объектом, поэтому группы
 * вкладываются. `applied` — значения для запроса списка: объект меняется,
 * только когда меняется применённое значение какого-либо фильтра. `apply()`
 * применяет допустимые фильтры и сбрасывает недопустимые.
 */
export class FilterGroup<
  TShape extends Record<string, IFilter<unknown>>,
> implements IFilter<FilterValues<TShape>> {
  readonly filters: TShape;

  constructor(filters: TShape) {
    this.filters = filters;

    makeObservable(this, {
      // Те же значения фильтров — тот же объект: без лишних перезапросов списка.
      value: computed({ equals: comparer.shallow }),
      applied: computed({ equals: comparer.shallow }),
      defaultValue: computed({ equals: comparer.shallow }),

      isDraftDefault: computed,
      isDefault: computed,
      isDirty: computed,
      isValid: computed,
      activeCount: computed,

      setValue: action.bound,
      apply: action.bound,
      cancel: action.bound,
      clear: action.bound,
      reset: action.bound,
    });
  }

  get value(): FilterValues<TShape> {
    return this._collect(filter => filter.value);
  }

  get applied(): FilterValues<TShape> {
    return this._collect(filter => filter.applied);
  }

  get defaultValue(): FilterValues<TShape> {
    return this._collect(filter => filter.defaultValue);
  }

  get isDraftDefault() {
    return this._list.every(filter => filter.isDraftDefault);
  }

  get isDefault() {
    return this._list.every(filter => filter.isDefault);
  }

  get isDirty() {
    return this._list.some(filter => filter.isDirty);
  }

  get isValid() {
    return this._list.every(filter => filter.isValid);
  }

  /** Сколько фильтров набора активно (применённое отлично от умолчания). */
  get activeCount() {
    return this._list.filter(filter => !filter.isDefault).length;
  }

  setValue(value: FilterValues<TShape>) {
    this._entries.forEach(([key, filter]) => filter.setValue(value[key]));
  }

  apply() {
    this._list.forEach(filter => filter.apply());
  }

  cancel() {
    this._list.forEach(filter => filter.cancel());
  }

  clear() {
    this._list.forEach(filter => filter.clear());
  }

  reset() {
    this._list.forEach(filter => filter.reset());
  }

  private get _entries(): [keyof TShape, IFilter<unknown>][] {
    return Object.entries(this.filters);
  }

  private get _list(): IFilter<unknown>[] {
    return Object.values(this.filters);
  }

  /** Объект значений по ключам набора. */
  private _collect(
    read: (filter: IFilter<unknown>) => unknown,
  ): FilterValues<TShape> {
    // Object.fromEntries теряет связь ключа и типа значения — её задаёт FilterValues.
    return Object.fromEntries(
      this._entries.map(([key, filter]) => [key, read(filter)]),
    ) as FilterValues<TShape>;
  }
}
