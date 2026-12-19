import { isEqual } from "lodash";
import { action, computed, makeObservable, observable } from "mobx";

import { type IFilter } from "./filter.types";

export interface IFilterConfig<TValue> {
  defaultValue: TValue;
  /**
   * Начальное значение, черновое и применённое (например, из URL); не
   * проверяется — варианты выбора могут быть ещё не известны. `undefined` —
   * значение по умолчанию.
   */
  initialValue?: TValue;
  /** Равенство значений; по умолчанию — структурное. */
  equals?: (left: TValue, right: TValue) => boolean;
  /** Допустимость значения (например, порядок границ диапазона). */
  validate?: (value: TValue) => boolean;
}

/**
 * Фильтр с произвольным значением: строка поиска, переключатель, диапазон,
 * дата, объект. Значение — неизменяемое (`observable.ref`): изменение — новым
 * значением. Значение по умолчанию допустимо всегда.
 */
export class Filter<TValue> implements IFilter<TValue> {
  value: TValue;
  applied: TValue;

  readonly defaultValue: TValue;

  protected readonly _equals: (left: TValue, right: TValue) => boolean;
  private readonly _validate?: (value: TValue) => boolean;

  constructor(config: IFilterConfig<TValue>) {
    this.defaultValue = config.defaultValue;
    this.value = config.initialValue ?? config.defaultValue;
    this.applied = this.value;
    this._equals = config.equals ?? isEqual;
    this._validate = config.validate;

    makeObservable(this, {
      value: observable.ref,
      applied: observable.ref,

      isDraftDefault: computed,
      isDefault: computed,
      isDirty: computed,
      isValid: computed,

      setValue: action.bound,
      apply: action.bound,
      cancel: action.bound,
      clear: action.bound,
      reset: action.bound,
    });
  }

  get isDraftDefault() {
    return this._equals(this.value, this.defaultValue);
  }

  get isDefault() {
    return this._equals(this.applied, this.defaultValue);
  }

  get isDirty() {
    return !this._equals(this.value, this.applied);
  }

  get isValid() {
    return this.isDraftDefault || this._isAllowed(this.value);
  }

  setValue(value: TValue) {
    this.value = value;
  }

  apply() {
    if (!this.isValid) this.reset();
    else if (this.isDirty) this.applied = this.value;
  }

  cancel() {
    this.value = this.applied;
  }

  clear() {
    this.value = this.defaultValue;
  }

  reset() {
    this.value = this.defaultValue;
    if (!this.isDefault) this.applied = this.defaultValue;
  }

  /** Допустимость значения, отличного от значения по умолчанию. */
  protected _isAllowed(value: TValue): boolean {
    return this._validate?.(value) ?? true;
  }
}
