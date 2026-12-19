import { computed, makeObservable } from "mobx";

import { Filter, type IFilterConfig } from "./filter";
import { type FilterOptions, type IFilterOption } from "./filter.types";
import { OptionsList } from "./options-list";

export interface ISelectFilterConfig<TValue> extends IFilterConfig<TValue> {
  options: FilterOptions<TValue>;
}

/**
 * Выбор одного варианта. Значение не из известных вариантов недопустимо:
 * `apply()` сбросит фильтр (например, вариант зависимого фильтра исчез после
 * смены родительского). «Ничего не выбрано» — `undefined` в типе значения и
 * значение по умолчанию: `new SelectFilter<Role | undefined>(...)`.
 */
export class SelectFilter<TValue> extends Filter<TValue> {
  private readonly _options: OptionsList<TValue>;

  constructor(config: ISelectFilterConfig<TValue>) {
    super(config);
    this._options = new OptionsList(config.options, this._equals);

    makeObservable(this, { options: computed });
  }

  get options(): readonly IFilterOption<TValue>[] {
    return this._options.items;
  }

  /** Вариант выбран в черновике. */
  isSelected(value: TValue): boolean {
    return this._equals(this.value, value);
  }

  protected override _isAllowed(value: TValue): boolean {
    return super._isAllowed(value) && this._options.has(value);
  }
}
