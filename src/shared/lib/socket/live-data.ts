/** Ключ записи. */
export type LiveKey = string | number;

/**
 * Данные, которые поддерживают события сервера: список или объект. После
 * переподключения перечитываются, если уже загружались. Холдеры подходят без
 * адаптера. Методы объявлены методами: цель с конкретным типом данных подходит
 * и действию, которому тип данных не важен.
 */
export interface ILiveTarget {
  /** Ещё не грузили: перечитывать нечего. */
  readonly isIdle: boolean;
  refresh(): unknown;
}

/**
 * Список — наследники `BaseListHolder` (`CollectionHolder`, `PagedHolder`,
 * `InfiniteHolder`, `FeedHolder`, `CursorHolder`). Действия по ключу требуют
 * у холдера `keyExtractor`.
 */
export interface ILiveList<TItem> extends ILiveTarget {
  exists(key: LiveKey): boolean;
  updateItem(key: LiveKey, item: TItem): void;
  /** Обновляет показанную запись или добавляет новую в конец. */
  upsertItem(key: LiveKey, item: TItem): void;
  removeItem(key: LiveKey): void;
  prependIfNotExists(key: LiveKey, item: TItem): void;
}

/** Объект: `EntityHolder`, `PollingHolder`. */
export interface ILiveEntity<TData> extends ILiveTarget {
  readonly data: TData | null;
  /** Правка показанных данных; без данных — ничего. */
  updateData(updater: (data: TData) => TData): void;
}

/** Действие над данными на событие сервера с данными `TPayload`. */
export type LiveHandler<TTarget, TPayload> = (
  target: TTarget,
  payload: TPayload,
) => void;

/** Перечитать данные, если они уже загружались. */
export const refreshLoaded = (target: ILiveTarget) => {
  if (!target.isIdle) target.refresh();
};

/**
 * Перечитать данные — когда событие правкой на месте не применить (вставка и
 * удаление сдвигают страницы). `when` — только если событие касается данных.
 */
export const liveRefresh =
  <TPayload = unknown, TTarget extends ILiveTarget = ILiveTarget>(
    when?: (payload: TPayload, target: TTarget) => boolean,
  ): LiveHandler<TTarget, TPayload> =>
  (target, payload) => {
    if (!when || when(payload, target)) refreshLoaded(target);
  };

/**
 * Изменённая запись: показанная обновляется. Не показанную список решает сам
 * (холдер с журналом запомнит замену на время загрузки).
 */
export const liveUpdate =
  <TItem>(
    keyOf: (item: TItem) => LiveKey,
  ): LiveHandler<ILiveList<TItem>, TItem> =>
  (list, item) => {
    list.updateItem(keyOf(item), item);
  };

/** Изменённая или новая запись: показанная обновляется, новая — в конец. */
export const liveUpsert =
  <TItem>(
    keyOf: (item: TItem) => LiveKey,
  ): LiveHandler<ILiveList<TItem>, TItem> =>
  (list, item) => {
    list.upsertItem(keyOf(item), item);
  };

/**
 * Изменённая запись: показанная обновляется, не показанная перечитывает
 * список — она могла попасть в текущую выборку (страницу, поиск).
 */
export const liveUpdateOrRefresh =
  <TItem>(
    keyOf: (item: TItem) => LiveKey,
  ): LiveHandler<ILiveList<TItem>, TItem> =>
  (list, item) => {
    const key = keyOf(item);

    if (list.exists(key)) list.updateItem(key, item);
    else refreshLoaded(list);
  };

/** Новая запись — в начало списка, если подходит под `when` (фильтр экрана). */
export const livePrepend =
  <TItem>(
    keyOf: (item: TItem) => LiveKey,
    when?: (item: TItem) => boolean,
  ): LiveHandler<ILiveList<TItem>, TItem> =>
  (list, item) => {
    if (!when || when(item)) list.prependIfNotExists(keyOf(item), item);
  };

/** Удалённая запись убирается из списка. */
export const liveRemove =
  <TPayload>(
    keyOf: (payload: TPayload) => LiveKey,
  ): LiveHandler<ILiveList<unknown>, TPayload> =>
  (list, payload) => {
    list.removeItem(keyOf(payload));
  };

/** Новые данные объекта: заменяют показанные, если это тот же объект. */
export const liveReplace =
  <TData>(
    keyOf: (data: TData) => LiveKey,
  ): LiveHandler<ILiveEntity<TData>, TData> =>
  (entity, next) => {
    entity.updateData(current =>
      keyOf(current) === keyOf(next) ? next : current,
    );
  };

/**
 * Точечная правка объекта по событию: `apply` возвращает новые данные или те
 * же, если событие их не касается.
 */
export const livePatch =
  <TData, TPayload>(
    apply: (data: TData, payload: TPayload) => TData,
  ): LiveHandler<ILiveEntity<TData>, TPayload> =>
  (entity, payload) => {
    entity.updateData(current => apply(current, payload));
  };
