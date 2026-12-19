import { computed, makeObservable, observable } from "mobx";

import { BaseInfiniteHolder } from "../base/base-infinite-holder";
import {
  type IHolderError,
  type IOffsetPage,
  type ItemKey,
  type OffsetQueryFn,
} from "../holder.types";

const DEFAULT_PAGE_SIZE = 20;

export interface IInfiniteHolderOptions<
  TItem,
  TArgs = void,
  TError extends IHolderError = IHolderError,
> {
  queryFn?: OffsetQueryFn<TItem, TArgs, TError>;
  /** Ключ элемента: дозагрузка не дублирует уже показанные. */
  keyExtractor?: (item: TItem) => ItemKey;
  pageSize?: number;
}

/** Бесконечный список по смещению. */
export class InfiniteHolder<
  TItem,
  TArgs = void,
  TError extends IHolderError = IHolderError,
> extends BaseInfiniteHolder<TItem, TArgs, TError, IOffsetPage<TItem>> {
  readonly pageSize: number;

  private readonly _queryFn?: OffsetQueryFn<TItem, TArgs, TError>;
  /** Сколько элементов сервера уже пройдено — смещение следующей страницы. */
  private _offset = 0;
  /** Всего на сервере; `undefined` — неизвестно, конец по неполной странице. */
  private _total: number | undefined = undefined;
  private _hasMore = false;

  constructor(options?: IInfiniteHolderOptions<TItem, TArgs, TError>) {
    super(options?.keyExtractor);
    this._queryFn = options?.queryFn;
    this.pageSize = options?.pageSize ?? DEFAULT_PAGE_SIZE;

    makeObservable<this, "_hasMore">(this, {
      _hasMore: observable,
      hasMore: computed,
    });
  }

  get hasMore() {
    return this._hasMore;
  }

  protected _requestPage(isFirst: boolean, args: TArgs, signal: AbortSignal) {
    if (!this._queryFn) {
      throw new Error("[InfiniteHolder] queryFn is not configured.");
    }

    return this._queryFn(
      { offset: isFirst ? 0 : this._offset, limit: this.pageSize, signal },
      args,
    );
  }

  protected _applyFirst(page: IOffsetPage<TItem> | null) {
    const items = page?.items ?? [];

    this._replaceItems(items);
    this._offset = items.length;
    this._updateHasMore(page);

    return items;
  }

  protected _applyNext(page: IOffsetPage<TItem> | null) {
    const items = page?.items ?? [];

    this._appendUnique(items);
    this._offset += items.length;
    this._updateHasMore(page);

    return items;
  }

  protected _resetPaging() {
    this._offset = 0;
    this._total = undefined;
    this._hasMore = false;
  }

  protected override _onCountChanged(delta: number) {
    this._offset = Math.max(0, this._offset + delta);
    if (this._total !== undefined)
      this._total = Math.max(0, this._total + delta);
  }

  protected _savePaging() {
    const { _offset: offset, _total: total, _hasMore: hasMore } = this;

    return () => {
      this._offset = offset;
      this._total = total;
      this._hasMore = hasMore;
    };
  }

  private _updateHasMore(page: IOffsetPage<TItem> | null) {
    this._total = page?.total;
    this._hasMore =
      page === null
        ? false
        : this._total !== undefined
          ? this._offset < this._total
          : page.items.length >= this.pageSize;
  }
}
