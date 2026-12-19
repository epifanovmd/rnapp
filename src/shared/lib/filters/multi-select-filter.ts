import { isEqual } from "lodash";
import { action, computed, makeObservable } from "mobx";

import { Filter, type IFilterConfig } from "./filter";
import { type FilterOptions, type IFilterOption } from "./filter.types";
import { OptionsList } from "./options-list";

export interface IMultiSelectFilterConfig<TValue> extends Omit<
  IFilterConfig<readonly TValue[]>,
  "defaultValue" | "equals"
> {
  /** По умолчанию — ничего не выбрано. */
  defaultValue?: readonly TValue[];
  options: FilterOptions<TValue>;
}

const includes = <TValue>(values: readonly TValue[], value: TValue) =>
  values.some(item => isEqual(item, value));

/** Одни и те же варианты, порядок выбора не важен. */
const isSameSelection = <TValue>(
  left: readonly TValue[],
  right: readonly TValue[],
) => left.length === right.length && left.every(item => includes(right, item));

/**
 * Выбор нескольких вариантов. Значение допустимо, если все выбранные — среди
 * известных вариантов; иначе `apply()` сбросит фильтр.
 */
export class MultiSelectFilter<TValue> extends Filter<readonly TValue[]> {
  private readonly _options: OptionsList<TValue>;

  constructor(config: IMultiSelectFilterConfig<TValue>) {
    super({
      ...config,
      defaultValue: config.defaultValue ?? [],
      equals: isSameSelection,
    });
    this._options = new OptionsList(config.options, isEqual);

    makeObservable(this, { options: computed, toggle: action.bound });
  }

  get options(): readonly IFilterOption<TValue>[] {
    return this._options.items;
  }

  /** Вариант выбран в черновике. */
  isSelected(value: TValue): boolean {
    return includes(this.value, value);
  }

  /** Выбирает вариант или снимает выбор. */
  toggle(value: TValue) {
    this.setValue(
      this.isSelected(value)
        ? this.value.filter(item => !isEqual(item, value))
        : [...this.value, value],
    );
  }

  protected override _isAllowed(values: readonly TValue[]): boolean {
    return (
      super._isAllowed(values) &&
      values.every(value => this._options.has(value))
    );
  }
}
