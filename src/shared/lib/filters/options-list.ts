import { computed, makeObservable } from "mobx";

import {
  type FilterOptions,
  type IFilterOption,
  type IOptionsSource,
} from "./filter.types";

const isSource = <TValue>(
  options: FilterOptions<TValue>,
): options is IOptionsSource<IFilterOption<TValue>> => "items" in options;

/**
 * Варианты из источника других элементов (например, DTO холдера):
 * `toOption` — вариант элемента.
 */
export const mapOptions = <TItem, TValue>(
  source: IOptionsSource<TItem>,
  toOption: (item: TItem) => IFilterOption<TValue>,
): IOptionsSource<IFilterOption<TValue>> => ({
  get items() {
    return source.items.map(toOption);
  },
  get isSuccess() {
    return source.isSuccess;
  },
});

/** Варианты выбора фильтра: статичные или из источника. */
export class OptionsList<TValue> {
  private readonly _options: FilterOptions<TValue>;
  private readonly _equals: (left: TValue, right: TValue) => boolean;

  constructor(
    options: FilterOptions<TValue>,
    equals: (left: TValue, right: TValue) => boolean,
  ) {
    this._options = options;
    this._equals = equals;

    makeObservable(this, { items: computed, isKnown: computed });
  }

  get items(): readonly IFilterOption<TValue>[] {
    return isSource(this._options) ? this._options.items : this._options;
  }

  /** Варианты известны: статичные — всегда, источника — после загрузки. */
  get isKnown(): boolean {
    return isSource(this._options) ? this._options.isSuccess : true;
  }

  /**
   * Значение среди вариантов. Пока варианты не известны (загрузка, ошибка),
   * проверить нельзя — значение допускается.
   */
  has(value: TValue): boolean {
    return (
      !this.isKnown ||
      this.items.some(option => this._equals(option.value, value))
    );
  }
}
