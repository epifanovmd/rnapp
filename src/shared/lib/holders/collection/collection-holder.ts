import { isEqual } from "lodash";
import { action, makeObservable, observable } from "mobx";

import { BaseListHolder } from "../base/base-list-holder";
import { type IFetchOptions } from "../entity/entity-holder";
import {
  HolderStatus,
  type IApiResponse,
  type IHolderError,
  type IHolderResult,
  type IRequestContext,
  type ItemKey,
  type QueryFn,
} from "../holder.types";

export interface ICollectionHolderOptions<
  TItem,
  TArgs = void,
  TError extends IHolderError = IHolderError,
> {
  queryFn?: QueryFn<TItem[], TArgs, TError>;
  /** Ключ элемента: поиск, обновление и удаление по ключу. */
  keyExtractor?: (item: TItem) => ItemKey;
}

const identity = <T>(value: T): T => value;

/** Список целиком, без пагинации. */
export class CollectionHolder<
  TItem,
  TArgs = void,
  TError extends IHolderError = IHolderError,
> extends BaseListHolder<TItem, TError> {
  private readonly _queryFn?: QueryFn<TItem[], TArgs, TError>;
  private _args: TArgs | undefined = undefined;
  /** Аргументы показанных данных: к ним возвращает отмена; `null` — ещё не грузили. */
  private _settledParams: { args: TArgs | undefined } | null = null;

  constructor(options?: ICollectionHolderOptions<TItem, TArgs, TError>) {
    super(options?.keyExtractor);
    this._queryFn = options?.queryFn;

    makeObservable<this, "_args">(this, {
      _args: observable.ref,
      load: action.bound,
      refresh: action.bound,
      fromApi: action.bound,
      setItems: action.bound,
      reset: action.bound,
    });
  }

  /** Аргументы последней загрузки. */
  get args(): TArgs | undefined {
    return this._args;
  }

  load(args: TArgs): Promise<IHolderResult<TItem[], TError>> {
    this._args = args;

    return this._fetch(context => this._query(args, context), identity, false);
  }

  /** Фоновая перезагрузка; без аргумента — с аргументами последней загрузки. */
  refresh(args?: TArgs): Promise<IHolderResult<TItem[], TError>> {
    const next = args === undefined ? (this._args as TArgs) : args;

    this._args = next;

    return this._fetch(context => this._query(next, context), identity, true);
  }

  /**
   * Загрузка разовым запросом; `select` достаёт список из ответа и должен быть
   * чистой функцией: запуск других запросов или `reset()` из него не поддерживается.
   */
  fromApi(
    fn: (context: IRequestContext) => Promise<IApiResponse<TItem[], TError>>,
    options?: IFetchOptions,
  ): Promise<IHolderResult<TItem[], TError>>;
  fromApi<TResponse>(
    fn: (context: IRequestContext) => Promise<IApiResponse<TResponse, TError>>,
    select: (response: TResponse) => TItem[],
    options?: IFetchOptions,
  ): Promise<IHolderResult<TItem[], TError>>;
  fromApi<TResponse>(
    fn: (context: IRequestContext) => Promise<IApiResponse<TResponse, TError>>,
    selectOrOptions?: ((response: TResponse) => TItem[]) | IFetchOptions,
    options?: IFetchOptions,
  ): Promise<IHolderResult<TItem[], TError>> {
    // Разовый запрос вытесняет незавершённую загрузку и относится к показанному.
    if (this._settledParams) this._args = this._settledParams.args;

    if (typeof selectOrOptions === "function") {
      return this._fetch(fn, selectOrOptions, options?.refresh ?? false);
    }

    return this._fetch(
      fn,
      // Без `select` перегрузка принимает только `IApiResponse<TItem[]>`:
      // здесь `TResponse` = `TItem[]`, но реализация перегрузок этого не знает.
      response => response as unknown as TItem[],
      selectOrOptions?.refresh ?? false,
    );
  }

  /** Список для текущих аргументов: ошибка запроса с ними его не стирает. */
  setItems(items: TItem[]) {
    this._replaceItems(items);
    this._settledParams = { args: this._args };
    this._commit(HolderStatus.Success);
  }

  /** Сброс в исходное состояние; идущий запрос отменяется. */
  reset() {
    this._abortActive();
    this._replaceItems([]);
    this._args = undefined;
    this._settledParams = null;
    this._commit(HolderStatus.Idle);
  }

  private _query(args: TArgs, context: IRequestContext) {
    if (!this._queryFn) {
      throw new Error("[CollectionHolder] queryFn is not configured.");
    }

    return this._queryFn(args, context);
  }

  private _fetch<TResponse>(
    fn: (context: IRequestContext) => Promise<IApiResponse<TResponse, TError>>,
    select: (response: TResponse) => TItem[],
    isRefresh: boolean,
  ): Promise<IHolderResult<TItem[], TError>> {
    // Параметры запроса фиксируются при старте: обработчики не читают изменяемые поля.
    const args = this._args;

    return this._request<TResponse, TItem[]>(signal => fn({ signal }), {
      onStart: () => {
        this.status =
          isRefresh && this._hasSettled
            ? HolderStatus.Refreshing
            : HolderStatus.Loading;
        this.error = null;
      },
      onSettle: () => {
        this._settledParams = { args };
      },
      onCancel: () => {
        this._restoreSettled();
        this._args = this._settledParams?.args;
      },
      onError: error => {
        // Список других аргументов не показывается под новыми.
        if (this._settledParams && !isEqual(this._settledParams.args, args))
          this._replaceItems([]);
        this._commit(HolderStatus.Error, error);
      },
      onSuccess: data => {
        const items = data === null ? [] : select(data);

        this.setItems(items);

        return items;
      },
    });
  }
}
