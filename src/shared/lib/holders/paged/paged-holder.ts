import { isEqual } from "lodash";
import { action, computed, makeObservable, observable } from "mobx";

import { BaseListHolder } from "../base/base-list-holder";
import {
  HolderStatus,
  type IHolderError,
  type IHolderResult,
  type ItemKey,
  type ITotalPage,
  type PagedQueryFn,
} from "../holder.types";

const DEFAULT_PAGE_SIZE = 20;

export interface IPagedHolderOptions<
  TItem,
  TArgs = void,
  TError extends IHolderError = IHolderError,
> {
  queryFn?: PagedQueryFn<TItem, TArgs, TError>;
  keyExtractor?: (item: TItem) => ItemKey;
  pageSize?: number;
  /** Страница первой загрузки (например, из URL). */
  initialPage?: number;
}

/** Номер и размер страницы с аргументами — что показано. */
interface IPagingState<TArgs> {
  page: number;
  pageSize: number;
  args: TArgs | undefined;
  hasArgs: boolean;
}

/** Те же страница, размер и аргументы. */
const isSamePage = <TArgs>(
  left: IPagingState<TArgs>,
  right: IPagingState<TArgs>,
): boolean =>
  left.page === right.page &&
  left.pageSize === right.pageSize &&
  isEqual(left.args, right.args);

/** Постраничный список: одна текущая страница. */
export class PagedHolder<
  TItem,
  TArgs = void,
  TError extends IHolderError = IHolderError,
> extends BaseListHolder<TItem, TError> {
  page: number;
  pageSize: number;
  totalCount = 0;

  private readonly _queryFn?: PagedQueryFn<TItem, TArgs, TError>;
  private _args: TArgs | undefined = undefined;
  private _hasArgs = false;
  /** Параметры показанной страницы: к ним возвращает отмена. */
  private _settledPaging: IPagingState<TArgs> = {
    page: 1,
    pageSize: DEFAULT_PAGE_SIZE,
    args: undefined,
    hasArgs: false,
  };

  constructor(options?: IPagedHolderOptions<TItem, TArgs, TError>) {
    super(options?.keyExtractor);
    this._queryFn = options?.queryFn;
    this.page = Math.max(1, options?.initialPage ?? 1);
    this.pageSize = options?.pageSize ?? DEFAULT_PAGE_SIZE;
    this._settledPaging = this._pagingState();

    makeObservable<this, "_args">(this, {
      _args: observable.ref,
      page: observable,
      pageSize: observable,
      totalCount: observable,

      pageCount: computed,
      hasNextPage: computed,
      hasPrevPage: computed,
      offset: computed,

      load: action.bound,
      refresh: action.bound,
      goToPage: action.bound,
      nextPage: action.bound,
      prevPage: action.bound,
      setPageSize: action.bound,
      setItems: action.bound,
      reset: action.bound,
    });
  }

  get pageCount() {
    return Math.max(1, Math.ceil(this.totalCount / this.pageSize));
  }

  get hasNextPage() {
    return this.page < this.pageCount;
  }

  get hasPrevPage() {
    return this.page > 1;
  }

  get offset() {
    return (this.page - 1) * this.pageSize;
  }

  /** Аргументы последней загрузки. */
  get args(): TArgs | undefined {
    return this._args;
  }

  /** Загрузка текущей страницы; новые аргументы возвращают на первую. */
  load(args: TArgs): Promise<IHolderResult<TItem[], TError>> {
    if (this._hasArgs && !isEqual(args, this._args)) this.page = 1;

    this._args = args;
    this._hasArgs = true;

    return this._fetchPage(false);
  }

  /** Фоновая перезагрузка текущей страницы. */
  refresh(): Promise<IHolderResult<TItem[], TError>> {
    return this._fetchPage(true);
  }

  /** Переход на страницу; после загрузки номер ограничен числом страниц. */
  goToPage(
    page: number,
    options?: { refresh?: boolean },
  ): Promise<IHolderResult<TItem[], TError>> {
    const upper = this._hasSettled ? this.pageCount : Infinity;

    this.page = Math.max(1, Math.min(page, upper));

    return this._fetchPage(options?.refresh ?? false);
  }

  nextPage(): Promise<IHolderResult<TItem[], TError>> {
    return this.goToPage(this.page + 1);
  }

  prevPage(): Promise<IHolderResult<TItem[], TError>> {
    return this.goToPage(this.page - 1);
  }

  /**
   * Новый размер страницы: возврат на первую и загрузка, если уже грузили или
   * грузят (идущий запрос отменяется). До первой загрузки — только параметры.
   */
  setPageSize(pageSize: number): Promise<IHolderResult<TItem[], TError>> {
    this.pageSize = pageSize;
    this.page = 1;

    if (!this._hasArgs && !this._hasSettled && this.isIdle) {
      this._settledPaging = this._pagingState();

      return Promise.resolve({ data: null, error: null, isCanceled: true });
    }

    return this._fetchPage(false);
  }

  /** Страница для текущих параметров: отмена идущего перехода её не заменит. */
  setItems(items: TItem[], totalCount: number) {
    this._replaceItems(items);
    this.totalCount = totalCount;
    this._settledPaging = this._pagingState();
    this._commit(HolderStatus.Success);
  }

  /** Сброс в исходное состояние; идущий запрос отменяется. */
  reset() {
    this._abortActive();
    this._replaceItems([]);
    this.totalCount = 0;
    this.page = 1;
    this._args = undefined;
    this._hasArgs = false;
    this._settledPaging = this._pagingState();
    this._commit(HolderStatus.Idle);
  }

  protected override _onCountChanged(delta: number) {
    this.totalCount = Math.max(0, this.totalCount + delta);
  }

  private _pagingState(): IPagingState<TArgs> {
    return {
      page: this.page,
      pageSize: this.pageSize,
      args: this._args,
      hasArgs: this._hasArgs,
    };
  }

  private async _fetchPage(
    isRefresh: boolean,
  ): Promise<IHolderResult<TItem[], TError>> {
    const queryFn = this._queryFn;
    // Параметры запроса фиксируются при старте: обработчики не читают изменяемые поля.
    const request = this._pagingState();
    const args = request.args as TArgs;
    const offset = (request.page - 1) * request.pageSize;
    const limit = request.pageSize;
    let redirect: Promise<IHolderResult<TItem[], TError>> | null = null;

    const result = await this._request<ITotalPage<TItem>, TItem[]>(
      signal => {
        if (!queryFn) {
          throw new Error("[PagedHolder] queryFn is not configured.");
        }

        return queryFn({ offset, limit, signal }, args);
      },
      {
        onStart: () => {
          this.status =
            isRefresh && this._hasSettled
              ? HolderStatus.Refreshing
              : HolderStatus.Loading;
          this.error = null;
        },
        onSettle: () => {
          if (!redirect) this._settledPaging = request;
        },
        onCancel: () => {
          this._restoreSettled();
          ({
            page: this.page,
            pageSize: this.pageSize,
            args: this._args,
            hasArgs: this._hasArgs,
          } = this._settledPaging);
        },
        onError: error => {
          // Страница других параметров не показывается под новыми.
          if (this._hasSettled && !isSamePage(this._settledPaging, request)) {
            this._replaceItems([]);
            // Общее число другой выдачи не описывает эту; другой страницы — описывает.
            if (!isEqual(this._settledPaging.args, request.args)) {
              this.totalCount = 0;
            }
          }
          this._commit(HolderStatus.Error, error);
        },
        onSuccess: page => {
          const items = page?.items ?? [];
          const totalCount = page?.total ?? 0;
          const lastPage = Math.max(1, Math.ceil(totalCount / limit));

          // Страница опустела (удалили последние элементы): пустой ответ не
          // применяется — сразу запрос последней существующей страницы.
          if (items.length === 0 && request.page > lastPage) {
            this.page = lastPage;
            redirect = this._fetchPage(isRefresh);

            return null;
          }

          this.setItems(items, totalCount);

          return items;
        },
      },
    );

    return redirect ?? result;
  }
}
