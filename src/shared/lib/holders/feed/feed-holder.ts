import { computed, makeObservable, observable } from "mobx";

import { BaseInfiniteHolder } from "../base/base-infinite-holder";
import {
  type CursorQueryFn,
  type ICursorPage,
  type IHolderError,
  type IListHolderOptions,
} from "../holder.types";

const DEFAULT_PAGE_SIZE = 20;

export interface IFeedHolderOptions<
  TItem,
  TArgs = void,
  TError extends IHolderError = IHolderError,
> extends IListHolderOptions<TItem> {
  queryFn?: CursorQueryFn<TItem, TArgs, TError>;
  pageSize?: number;
}

/**
 * Лента с дозагрузкой по непрозрачному серверному курсору (`nextCursor`).
 * Новые события — `prependIfNotExists`.
 */
export class FeedHolder<
  TItem,
  TArgs = void,
  TError extends IHolderError = IHolderError,
> extends BaseInfiniteHolder<TItem, TArgs, TError, ICursorPage<TItem>> {
  readonly pageSize: number;

  private readonly _queryFn?: CursorQueryFn<TItem, TArgs, TError>;
  private _cursor: string | null = null;

  constructor(options?: IFeedHolderOptions<TItem, TArgs, TError>) {
    super(options);
    this._queryFn = options?.queryFn;
    this.pageSize = options?.pageSize ?? DEFAULT_PAGE_SIZE;

    makeObservable<this, "_cursor">(this, {
      _cursor: observable,
      hasMore: computed,
    });
  }

  get hasMore() {
    return this._cursor !== null;
  }

  protected _requestPage(isFirst: boolean, args: TArgs, signal: AbortSignal) {
    if (!this._queryFn) {
      throw new Error("[FeedHolder] queryFn is not configured.");
    }

    return this._queryFn(
      { cursor: isFirst ? null : this._cursor, limit: this.pageSize, signal },
      args,
    );
  }

  protected _applyFirst(page: ICursorPage<TItem> | null) {
    const items = page?.items ?? [];

    this._applyItems(items);
    this._cursor = page?.nextCursor ?? null;

    return items;
  }

  protected _applyNext(page: ICursorPage<TItem> | null) {
    const items = page?.items ?? [];

    this._appendUnique(items);
    this._cursor = page?.nextCursor ?? null;

    return items;
  }

  protected _resetPaging() {
    this._cursor = null;
  }

  protected _savePaging() {
    const cursor = this._cursor;

    return () => {
      this._cursor = cursor;
    };
  }
}
