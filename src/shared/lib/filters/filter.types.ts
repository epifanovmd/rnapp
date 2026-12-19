/**
 * Фильтр со значением любого типа: черновик правит пользователь, `apply()`
 * переносит его в применённое значение — из него строится запрос списка.
 * Группа фильтров (`FilterGroup`) — тоже фильтр: группы вкладываются.
 *
 * Действия объявлены методами, не свойствами-функциями: параметры методов
 * бивариантны, и `IFilter<string>` подходит как `IFilter<unknown>` группы.
 */
export interface IFilter<TValue> {
  /** Черновик. */
  readonly value: TValue;
  /** Применённое значение. */
  readonly applied: TValue;
  readonly defaultValue: TValue;
  /** Черновик равен значению по умолчанию. */
  readonly isDraftDefault: boolean;
  /** Применённое значение равно значению по умолчанию: фильтр не активен. */
  readonly isDefault: boolean;
  /** Черновик не применён. */
  readonly isDirty: boolean;
  /** Черновик допустим: `apply()` его применит. */
  readonly isValid: boolean;
  setValue(value: TValue): void;
  /**
   * Применяет черновик. Недопустимый не применяется: фильтр сбрасывается к
   * умолчанию, у группы — каждый недопустимый фильтр.
   */
  apply(): void;
  /** Черновик — к применённому значению. */
  cancel(): void;
  /** Черновик — к значению по умолчанию; применённое не меняется. */
  clear(): void;
  /** Черновик и применённое — к значению по умолчанию. */
  reset(): void;
}

/** Значения фильтров набора по ключам. */
export type FilterValues<TShape extends Record<string, IFilter<unknown>>> = {
  readonly [K in keyof TShape]: TShape[K] extends IFilter<infer V> ? V : never;
};

/** Вариант выбора. */
export interface IFilterOption<TValue> {
  readonly label: string;
  readonly value: TValue;
}

/**
 * Источник вариантов, известных не сразу (загрузка). Ему соответствует холдер
 * списка (`CollectionHolder`): `items` и `isSuccess`.
 */
export interface IOptionsSource<TItem> {
  readonly items: readonly TItem[];
  /** Список вариантов известен: только тогда значение проверяется по нему. */
  readonly isSuccess: boolean;
}

/** Варианты выбора: статичный список или источник. */
export type FilterOptions<TValue> =
  readonly IFilterOption<TValue>[] | IOptionsSource<IFilterOption<TValue>>;
