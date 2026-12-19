import { action, computed, makeObservable, observable } from "mobx";

import { BaseInfiniteHolder } from "../base/base-infinite-holder";
import { canceledResult } from "../base/settle";
import {
  type HolderError,
  type IHolderError,
  type IHolderResult,
  RequestStatus,
} from "../holder.types";
import {
  type CursorWindowQueryFn,
  type ICursorRequest,
  type ICursorWindow,
} from "./cursor.types";
import { mergeItems } from "./merge-items";

const DEFAULT_LIMIT = 50;
const DEFAULT_PAGE_LIMIT = 30;

export interface ICursorHolderOptions<
  TItem,
  TError extends IHolderError = IHolderError,
> {
  queryFn?: CursorWindowQueryFn<TItem, TError>;
  /** Ключ элемента — он же курсор запросов `before` / `after` / `around`. */
  keyExtractor: (item: TItem) => string;
  /** Порядок окна: первым — самый новый. */
  sort: (left: TItem, right: TItem) => number;
  /** Размер первого окна. */
  limit?: number;
  /** Размер подгружаемой страницы. */
  pageLimit?: number;
}

/**
 * Двунаправленная лента (чат) на общем конвейере: аргумент загрузки — ключ
 * ленты. Первое окно — последние элементы или окно вокруг (`navigateTo`);
 * подгрузка старых — `loadMore`, новых — `loadNewer`; одновременно идёт один
 * запрос. События — `receive`: в окно, если попадают в его диапазон, иначе
 * придут с подгрузкой. Ключ — идентичность сообщения во всех лентах, место
 * сообщения в `sort` неизменно (ключ — курсор запросов).
 */
export class CursorHolder<
  TItem,
  TError extends IHolderError = IHolderError,
> extends BaseInfiniteHolder<TItem, string, TError, ICursorWindow<TItem>> {
  hasNewer = false;
  loadNewerStatus = RequestStatus.Idle;
  loadNewerError: HolderError<TError> | null = null;

  readonly limit: number;
  readonly pageLimit: number;

  private readonly _queryFn?: CursorWindowQueryFn<TItem, TError>;
  private readonly _keyOf: (item: TItem) => string;
  private readonly _sort: (left: TItem, right: TItem) => number;
  private _hasMore = false;
  /** Ключ ленты, чьё окно в списке; `null` — список ничей. */
  private _windowKey: string | null = null;
  /** Переход к элементу: окно вокруг него для следующей загрузки первого окна. */
  private _pendingAround: string | null = null;
  private _requestAround: string | null = null;
  /** Курсор дозагрузки старых — край окна на момент запроса. */
  private _olderCursor: string | null = null;

  constructor(options: ICursorHolderOptions<TItem, TError>) {
    super(options.keyExtractor);
    this._queryFn = options.queryFn;
    this._keyOf = options.keyExtractor;
    this._sort = options.sort;
    this.limit = options.limit ?? DEFAULT_LIMIT;
    this.pageLimit = options.pageLimit ?? DEFAULT_PAGE_LIMIT;

    makeObservable<this, "_hasMore">(this, {
      _hasMore: observable,
      hasNewer: observable,
      loadNewerStatus: observable,
      loadNewerError: observable.ref,

      hasMore: computed,
      isLoadingNewer: computed,
      isLoadNewerError: computed,
      canLoadNewer: computed,
      newestKey: computed,
      oldestKey: computed,

      loadNewer: action.bound,
      navigateTo: action.bound,
      receive: action.bound,
      setItems: action.bound,
    });
  }

  get hasMore() {
    return this._hasMore;
  }

  get isLoadingNewer() {
    return this.loadNewerStatus === RequestStatus.Loading;
  }

  get isLoadNewerError() {
    return this.loadNewerStatus === RequestStatus.Error;
  }

  /** Подгрузка новых доступна: окно отстало, загружено успешно, подгрузки нет. */
  get canLoadNewer() {
    return this.hasNewer && this.isSuccess && this._isDirectionalIdle();
  }

  /** Ключ самого нового элемента окна. */
  get newestKey(): string | null {
    const first = this.items[0];

    return first === undefined ? null : this._keyOf(first);
  }

  /** Ключ самого старого элемента окна. */
  get oldestKey(): string | null {
    const last = this.items[this.items.length - 1];

    return last === undefined ? null : this._keyOf(last);
  }

  /** Подгрузка более новых элементов окна. */
  loadNewer(): Promise<IHolderResult<TItem[], TError>> {
    const key = this._windowKey;

    if (key === null || !this.canLoadNewer) {
      return Promise.resolve(canceledResult());
    }

    let cursor: string | null = null;

    return this._request<ICursorWindow<TItem>, TItem[]>(
      signal =>
        this._query({
          key,
          after: cursor ?? undefined,
          limit: this.pageLimit,
          signal,
        }),
      {
        onStart: () => {
          this.loadNewerStatus = RequestStatus.Loading;
          this.loadNewerError = null;
          cursor = this.newestKey;
          this._startJournal();
        },
        onSuccess: page => {
          const items = page?.items ?? [];

          this.hasNewer = page?.hasNewer ?? false;
          // Без опорного ключа (окно опустело) ответ — окно целиком.
          if (cursor === null) this._hasMore = page?.hasMore ?? false;
          this._replaceItems(this._merge(this.items, items));
          // Окно дошло до начала — события периода подгрузки в нём.
          this._applyJournal();
          this.loadNewerStatus = RequestStatus.Success;

          return items;
        },
        onError: error => {
          this._dropJournal();
          this.loadNewerStatus = RequestStatus.Error;
          this.loadNewerError = error;
        },
        onCancel: () => {
          this._dropJournal();
          this._onDirectionalCancel();
        },
      },
    );
  }

  /**
   * Переход к элементу текущего ключа: он в окне этого ключа — сразу `true`;
   * иначе окно вокруг него. Последний переход побеждает: идущая загрузка
   * отменяется.
   */
  navigateTo(itemKey: string): Promise<boolean> {
    const key = this.args;

    if (key === undefined) return Promise.resolve(false);
    if (this.isBusy) this.cancel();
    // Отмена могла вернуть другой ключ — его окно не в счёт. Без запроса окно
    // принадлежит `args` (в том числе события после ошибки загрузки).
    if (this.args === key && this.exists(itemKey)) {
      return Promise.resolve(true);
    }

    this._pendingAround = itemKey;

    return this.load(key).then(
      result => !result.isCanceled && !result.error && this.exists(itemKey),
    );
  }

  /**
   * Новый элемент (событие из сокета): известный — обновляется; попадающий в
   * диапазон окна — в окно по порядку; новее начала отставшего окна
   * (`hasNewer`) или старше его конца при `hasMore` — не показывается и придёт
   * с подгрузкой. Во время запроса сохраняется: попадёт в окно, если оно по
   * ответу будет в диапазоне.
   */
  receive(item: TItem) {
    const itemKey = this._keyOf(item);

    if (this.exists(itemKey)) {
      this.updateItem(itemKey, item);

      return;
    }

    if (this._isInRange(this.items, item)) {
      this._writeLocal(this._merge(this.items, [item]), 1);
    } else {
      this._logInsert(item);
    }
  }

  /**
   * Окно ключа вручную: ключ становится текущим (`args`). Идущая подгрузка и
   * загрузка другого ключа отменяются; во время загрузки первого окна этого
   * ключа отмена вернёт к записанному, ответ — заменит его.
   */
  setItems(key: string, items: TItem[], hasMore: boolean, hasNewer: boolean) {
    this._writeManual(key, () => {
      this._windowKey = key;
      this._replaceItems(this._merge([], items));
      this._hasMore = hasMore;
      this.hasNewer = hasNewer;
    });
  }

  protected _requestPage(isFirst: boolean, key: string, signal: AbortSignal) {
    return isFirst
      ? this._query({
          key,
          around: this._requestAround ?? undefined,
          limit: this.limit,
          signal,
        })
      : this._query({
          key,
          before: this._olderCursor ?? undefined,
          limit: this.pageLimit,
          signal,
        });
  }

  /** Окно другого ключа на время загрузки не показывается. */
  protected override _onFirstStart(_isRefresh: boolean, key: string): boolean {
    this._requestAround = this._pendingAround;
    this._pendingAround = null;
    this.loadNewerStatus = RequestStatus.Idle;
    this.loadNewerError = null;

    if (this._windowKey !== key) {
      if (this.items.length > 0) this._replaceItems([]);
      this._windowKey = null;
      this._hasMore = false;
      this.hasNewer = false;
    }

    // Фоновая загрузка — если окно этого ключа уже на экране.
    return this._windowKey === key && this.items.length > 0;
  }

  protected _applyFirst(page: ICursorWindow<TItem> | null, key: string) {
    const items = this._merge([], page?.items ?? []);

    this._replaceItems(items);
    this._hasMore = page?.hasMore ?? false;
    this.hasNewer = page?.hasNewer ?? false;
    this._windowKey = key;

    return items;
  }

  protected _applyNext(page: ICursorWindow<TItem> | null) {
    const items = page?.items ?? [];

    this._replaceItems(this._merge(this.items, items));
    this._hasMore = page?.hasMore ?? false;
    // Без опорного ключа (окно опустело) ответ — окно целиком.
    if (this._olderCursor === null) this.hasNewer = page?.hasNewer ?? false;

    return items;
  }

  protected _resetPaging() {
    this._windowKey = null;
    this._hasMore = false;
    this.hasNewer = false;
    this.loadNewerStatus = RequestStatus.Idle;
    this.loadNewerError = null;
    this._pendingAround = null;
    this._requestAround = null;
  }

  /** Окно до загрузки первого окна: признаки краёв и его ключ. */
  protected _savePaging() {
    const { _hasMore: hasMore, hasNewer, _windowKey: windowKey } = this;

    return () => {
      this._windowKey = windowKey;
      this._hasMore = hasMore;
      this.hasNewer = hasNewer;
      this._requestAround = null;
    };
  }

  /**
   * Вставленные во время запроса — по порядку окна и только в диапазоне
   * основы (края ответа, а не оставшихся строк: восстановленная строка края —
   * в окне): за открытым краем они придут с подгрузкой.
   */
  protected override _placeInserted(
    list: TItem[],
    inserted: TItem[],
    base: readonly TItem[],
  ) {
    return this._merge(
      list,
      inserted.filter(item => this._isInRange(base, item)),
    );
  }

  /** Порядок окна — `sort`: событие в диапазоне ответа не отсекается. */
  protected override _knowsOrder() {
    return true;
  }

  protected override _isDirectionalIdle() {
    return !this.isLoadingMore && !this.isLoadingNewer;
  }

  protected override _onLoadMoreStart() {
    this._olderCursor = this.oldestKey;
  }

  /** Подгрузка новых отменена или вытеснена. */
  protected override _onDirectionalCancel() {
    this.loadNewerStatus = RequestStatus.Idle;
  }

  private _query(request: ICursorRequest) {
    if (!this._queryFn) {
      throw new Error("[CursorHolder] queryFn is not configured.");
    }

    return this._queryFn(request);
  }

  /**
   * Элемент в диапазоне окна `list`: не новее начала, если есть более новые
   * (`hasNewer`), и не старше конца, если есть более старые (`hasMore`).
   */
  private _isInRange(list: readonly TItem[], item: TItem) {
    const newest = list[0];
    const oldest = list[list.length - 1];

    if (this.hasNewer && (newest === undefined || this._sort(item, newest) < 0))
      return false;

    return !(
      this._hasMore &&
      (oldest === undefined || this._sort(item, oldest) > 0)
    );
  }

  private _merge(base: readonly TItem[], incoming: readonly TItem[]) {
    return mergeItems(base, incoming, this._keyOf, this._sort);
  }
}
