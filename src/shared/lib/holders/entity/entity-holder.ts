import { isEqual } from "lodash";
import { action, computed, makeObservable, observable } from "mobx";

import { BaseHolder } from "../base/base-holder";
import { shareValue } from "../base/structural-sharing";
import {
  HolderStatus,
  type IApiResponse,
  type IHolderError,
  type IHolderResult,
  type IRequestContext,
  type IStructuralSharingOptions,
  type QueryFn,
} from "../holder.types";

export interface IEntityHolderOptions<
  TData,
  TArgs = void,
  TError extends IHolderError = IHolderError,
> extends IStructuralSharingOptions {
  queryFn?: QueryFn<TData, TArgs, TError>;
  /** Данные до первой загрузки; статус сразу `Success`. */
  initialData?: TData;
}

export interface IFetchOptions {
  /** Фоновая загрузка: статус `Refreshing`, данные видны. */
  refresh?: boolean;
}

/** Одна сущность: `data` и загрузка по аргументам. */
export class EntityHolder<
  TData,
  TArgs = void,
  TError extends IHolderError = IHolderError,
> extends BaseHolder<TError> {
  data: TData | null = null;

  private readonly _queryFn?: QueryFn<TData, TArgs, TError>;
  private readonly _structuralSharing: boolean;
  private _args: TArgs | undefined = undefined;
  /** Аргументы показанных данных: к ним возвращает отмена; `null` — ещё не грузили. */
  private _settledParams: { args: TArgs | undefined } | null = null;

  constructor(options?: IEntityHolderOptions<TData, TArgs, TError>) {
    super();
    this._queryFn = options?.queryFn;
    this._structuralSharing = options?.structuralSharing ?? true;

    makeObservable<this, "_args">(this, {
      data: observable.ref,
      _args: observable.ref,

      isEmpty: computed,
      isFilled: computed,

      load: action.bound,
      refresh: action.bound,
      fromApi: action.bound,
      setData: action.bound,
      updateData: action.bound,
      reset: action.bound,
    });

    if (options?.initialData !== undefined) {
      this.data = options.initialData;
      this._commit(HolderStatus.Success);
    }
  }

  /** Загружено, и сущности нет. */
  get isEmpty() {
    return this.isSuccess && this.data === null;
  }

  get isFilled() {
    return this.data !== null;
  }

  /** Аргументы последней загрузки. */
  get args(): TArgs | undefined {
    return this._args;
  }

  load(args: TArgs): Promise<IHolderResult<TData, TError>> {
    return this._loadWith(args, false);
  }

  /** Фоновая перезагрузка; без аргумента — с аргументами последней загрузки. */
  refresh(args?: TArgs): Promise<IHolderResult<TData, TError>> {
    return this._loadWith(
      args === undefined ? (this._args as TArgs) : args,
      true,
    );
  }

  /** Загрузка разовым запросом вместо `queryFn`. */
  fromApi(
    fn: (context: IRequestContext) => Promise<IApiResponse<TData, TError>>,
    options?: IFetchOptions,
  ): Promise<IHolderResult<TData, TError>> {
    return this._fetch(fn, options?.refresh ?? false, this._shownArgs());
  }

  /** Данные для текущих аргументов: ошибка запроса с ними данные не стирает. */
  setData(data: TData) {
    this._write(data);
    this._settledParams = { args: this._args };
    this._commit(HolderStatus.Success);
  }

  /**
   * Точечное изменение показанных данных (событие из сокета): статус и привязка
   * к аргументам не меняются; без данных — ничего.
   */
  updateData(updater: (data: TData) => TData) {
    if (this.data !== null) this._write(updater(this.data));
  }

  /** Сброс в исходное состояние; идущий запрос отменяется. */
  reset() {
    this._abortActive();
    this.data = null;
    this._args = undefined;
    this._settledParams = null;
    this._commit(HolderStatus.Idle);
  }

  /** Загрузка с явными аргументами: `undefined` — значение, а не «прежние». */
  protected _loadWith(
    args: TArgs,
    isRefresh: boolean,
  ): Promise<IHolderResult<TData, TError>> {
    return this._fetch(context => this._query(args, context), isRefresh, args);
  }

  /**
   * Аргументы показанных данных: разовый запрос вытесняет незавершённую загрузку
   * и относится к тому, что на экране.
   */
  private _shownArgs(): TArgs | undefined {
    return this._settledParams ? this._settledParams.args : this._args;
  }

  /** Запись данных; равные прежним по содержимому сохраняют ссылку. */
  private _write(data: TData | null) {
    this.data = this._structuralSharing ? shareValue(this.data, data) : data;
  }

  private _query(args: TArgs, context: IRequestContext) {
    if (!this._queryFn) {
      throw new Error("[EntityHolder] queryFn is not configured.");
    }

    return this._queryFn(args, context);
  }

  private _fetch(
    fn: (context: IRequestContext) => Promise<IApiResponse<TData, TError>>,
    isRefresh: boolean,
    args: TArgs | undefined,
  ): Promise<IHolderResult<TData, TError>> {
    return this._request<TData, TData>(signal => fn({ signal }), {
      onStart: () => {
        // Аргументы публикуются, когда запрос уже владеет состоянием: реакция
        // на них (например, остановка) отменяет его до отправки.
        this._args = args;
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
        // Данные других аргументов не показываются под новыми.
        if (this._settledParams && !isEqual(this._settledParams.args, args))
          this.data = null;
        this._commit(HolderStatus.Error, error);
      },
      onSuccess: data => {
        this._write(data);
        this._commit(HolderStatus.Success);

        return this.data;
      },
    });
  }
}
