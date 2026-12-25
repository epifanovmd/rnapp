import { isEqual } from "lodash";
import { action, computed, makeObservable, observable } from "mobx";

import {
  type HolderError,
  HolderStatus,
  type IApiResponse,
  type IHolderError,
  type IHolderResult,
  type IListHolderOptions,
  type ItemKey,
  type RequestStatus,
} from "../holder.types";
import { BaseListHolder } from "./base-list-holder";
import { ChangeJournal, type InsertPlacement } from "./change-journal";
import { DirectionalRequest } from "./directional-request";
import { type ItemChange } from "./item-changes";
import { canceledResult } from "./settle";
import { withoutKnown } from "./without-known";

/** Список до загрузки первой страницы: элементы и восстановление пагинации подкласса. */
interface IListState<TItem> {
  items: TItem[];
  restore: () => void;
}

/** Подгрузка в одном направлении: запрос и запись его страницы. */
interface IDirectionalLoad<TPage, TItem, TError extends IHolderError> {
  /** Начало подгрузки (до запроса): зафиксировать курсор. */
  onStart?: () => void;
  request: (signal: AbortSignal) => Promise<IApiResponse<TPage, TError>>;
  /** Записать страницу ответа; вернуть её элементы. */
  apply: (page: TPage | null) => TItem[];
}

/**
 * Загрузка первой страницы с учётом цепочки вытеснений: список до первой из
 * них и место этого снимка в журнале.
 */
interface IFirstLoad<TItem, TArgs> {
  args: TArgs;
  before: IListState<TItem>;
  /** Изменения журнала с этого места к снимку ещё не применены. */
  from: number;
}

/**
 * Основа списков с дозагрузкой. Первая страница — общий статус холдера,
 * следующие — `loadMoreStatus`: ошибка дозагрузки не скрывает загруженное.
 * Новая загрузка первой страницы отменяет идущую дозагрузку.
 *
 * Локальные изменения во время запроса данных (события, правки) записываются
 * по порядку в один журнал (нужен `keyExtractor`); итог запроса строит из
 * основы и журнала `replayJournal`. Основа загрузки первой страницы — страница
 * ответа (успех), список до загрузки (отмена или ошибка тех же аргументов) или
 * пустой список (ошибка других аргументов); дозагрузки — список с её страницей.
 */
export abstract class BaseInfiniteHolder<
  TItem,
  TArgs,
  TError extends IHolderError,
  TPage,
> extends BaseListHolder<TItem, TError> {
  /** Подгрузка старых: `loadMore`. */
  protected readonly _older: DirectionalRequest<TError>;

  private _args: TArgs | undefined = undefined;
  /** Идущая загрузка первой страницы; `null` — не грузится. */
  private _first: IFirstLoad<TItem, TArgs> | null = null;
  /**
   * Изменения во время запроса данных по порядку: ответ мог быть собран до
   * них. Ведётся только с `keyExtractor`.
   */
  private readonly _journal: ChangeJournal<TItem, TArgs>;
  /** Все направления подгрузки: одновременно идёт одна. */
  private readonly _directions: DirectionalRequest<TError>[] = [];
  /** Аргументы показанного списка: к ним возвращает отмена; `null` — ещё не грузили. */
  private _settledParams: { args: TArgs | undefined } | null = null;

  constructor(options: IListHolderOptions<TItem> = {}) {
    super(options);
    this._journal = new ChangeJournal(options.keyExtractor, isEqual);
    this._older = this._addDirection();

    makeObservable<this, "_args">(this, {
      _args: observable.ref,

      isLoadingMore: computed,
      canLoadMore: computed,
      isLoadMoreError: computed,

      load: action.bound,
      refresh: action.bound,
      loadMore: action.bound,
      reset: action.bound,
    });
  }

  /** Есть следующая страница. */
  abstract get hasMore(): boolean;

  /**
   * Дозагрузка доступна: есть следующая страница, список загружен успешно,
   * дозагрузка не идёт. По нему — кнопка «Показать ещё» и `onEndReached`.
   */
  get canLoadMore() {
    return this.hasMore && this.isSuccess && this._isDirectionalIdle();
  }

  get loadMoreStatus(): RequestStatus {
    return this._older.status;
  }

  get loadMoreError(): HolderError<TError> | null {
    return this._older.error;
  }

  get isLoadingMore() {
    return this._older.isLoading;
  }

  get isLoadMoreError() {
    return this._older.isError;
  }

  /** Аргументы последней загрузки. */
  get args(): TArgs | undefined {
    return this._args;
  }

  /** Загрузка первой страницы. */
  load(args: TArgs): Promise<IHolderResult<TItem[], TError>> {
    this._args = args;

    return this._fetchFirst(false);
  }

  /** Фоновая перезагрузка первой страницы (pull-to-refresh). */
  refresh(args?: TArgs): Promise<IHolderResult<TItem[], TError>> {
    if (args !== undefined) this._args = args;

    return this._fetchFirst(true);
  }

  /** Следующая страница; без неё или во время загрузки — ничего. */
  loadMore(): Promise<IHolderResult<TItem[], TError>> {
    // Только у успешно загруженного списка: курсор и аргументы относятся к нему.
    if (!this.canLoadMore) {
      return Promise.resolve(canceledResult());
    }

    const args = this._args as TArgs;

    return this._loadDirection(this._older, {
      onStart: () => this._onLoadMoreStart(args),
      request: signal => this._requestPage(false, args, signal),
      apply: page => this._applyNext(page),
    });
  }

  /** Сброс в исходное состояние; идущий запрос отменяется. */
  reset() {
    this._abortActive();
    this._replaceItems([]);
    this._args = undefined;
    this._settledParams = null;
    this._first = null;
    this._journal.stop();
    this._directions.forEach(direction => direction.clear());
    this._resetPaging();
    this._commit(HolderStatus.Idle);
  }

  /** Запрос страницы: первой или следующей. */
  protected abstract _requestPage(
    isFirst: boolean,
    args: TArgs,
    signal: AbortSignal,
  ): Promise<IApiResponse<TPage, TError>>;

  /** Применить первую страницу этих аргументов: список и состояние пагинации. */
  protected abstract _applyFirst(page: TPage | null, args: TArgs): TItem[];

  /** Применить следующую страницу; вернуть её элементы. */
  protected abstract _applyNext(page: TPage | null): TItem[];

  /** Сбросить состояние пагинации. */
  protected abstract _resetPaging(): void;

  /** Сохранить состояние пагинации подкласса; возвращает его восстановление. */
  protected abstract _savePaging(): () => void;

  /** Не идёт подгрузка ни в одном направлении. */
  protected _isDirectionalIdle(): boolean {
    return this._directions.every(direction => !direction.isLoading);
  }

  /** Новое направление подгрузки (у курсора — новые); вызывать в конструкторе. */
  protected _addDirection(): DirectionalRequest<TError> {
    const direction = new DirectionalRequest<TError>();

    this._directions.push(direction);

    return direction;
  }

  /**
   * Подгрузка в направлении `direction`: ответ дописывается к списку, изменения
   * периода подгрузки — поверх него. Условие подгрузки проверяет вызывающий.
   */
  protected _loadDirection(
    direction: DirectionalRequest<TError>,
    load: IDirectionalLoad<TPage, TItem, TError>,
  ): Promise<IHolderResult<TItem[], TError>> {
    return this._request<TPage, TItem[]>(load.request, {
      onStart: () => {
        direction.start();
        load.onStart?.();
        this._journal.start();
      },
      onSuccess: page => {
        const items = load.apply(page);

        this._replayOnto(0, this._args);
        this._journal.stop();
        direction.succeed();

        return items;
      },
      onError: error => {
        this._journal.stop();
        direction.fail(error);
      },
      onCancel: () => {
        this._journal.stop();
        direction.cancel();
      },
    });
  }

  /**
   * Начало загрузки первой страницы (до запроса, после сохранения списка).
   * Возвращает, считать ли загрузку фоновой (`Refreshing`).
   */
  protected _onFirstStart(isRefresh: boolean, _args: TArgs): boolean {
    return isRefresh && this._hasSettled;
  }

  /** Начало дозагрузки списка этих аргументов. */
  protected _onLoadMoreStart(_args: TArgs) {}

  /**
   * Место вставок журнала. По умолчанию (ленты без известного порядка) — в
   * начало, а найденная в ответе неповторная вставка отсекает более ранние.
   */
  protected _insertPlacement(): InsertPlacement<TItem> {
    return {
      cutsEarlier: true,
      place: (list, inserted) => [...inserted, ...list],
    };
  }

  /**
   * Ручная запись списка для этих аргументов (`write` меняет список и
   * пагинацию): они становятся показанными, статус — `Success`. Подгрузке и
   * загрузке других аргументов записанное чужое — они отменяются. Во время
   * загрузки первой страницы тех же аргументов записанное — то, к чему вернёт
   * отмена; ответ его заменит (с событиями журнала, в том числе более ранними).
   */
  protected _writeManual(args: TArgs, write: () => void) {
    const first = this._first;

    if (!this._isDirectionalIdle() || (first && !isEqual(first.args, args))) {
      this._abortActive();
      this._first = null;
      this._journal.stop();
      this._directions.forEach(direction => direction.cancel());
    }

    write();
    this._args = args;
    this._settledParams = { args };
    // Отмена вернёт к записанному; ответ мог быть собран и до прежних событий.
    if (this._first) {
      this._first.before = this._saveList();
      this._first.from = this._journal.end;
    }
    this._commit(HolderStatus.Success);
  }

  /**
   * Вставка, не показанная сейчас (событие для отставшего окна), — в журнал
   * идущего запроса: ответ может её не содержать.
   */
  protected _logInsert(item: TItem) {
    this._journal.recordInsert(item, this._args);
  }

  protected override _onLocalChange(
    prev: readonly TItem[],
    next: readonly TItem[],
  ) {
    this._journal.recordDiff(prev, next, this._args);
  }

  protected override _onMissingKey(key: ItemKey, change: ItemChange<TItem>) {
    this._journal.record(key, change, this._args);
  }

  /** Добавление в конец без дублей по ключу (если ключ задан). */
  protected _appendUnique(items: TItem[]) {
    const keyOf = this._keyExtractor;

    this._replaceItems([
      ...this.items,
      ...(keyOf ? withoutKnown(this.items, items, keyOf) : items),
    ]);
  }

  private _saveList(): IListState<TItem> {
    return { items: this.items, restore: this._savePaging() };
  }

  /**
   * Журнал с места `from` — к текущему списку (основе) для аргументов
   * `target`; счётчики сдвигаются на разницу.
   */
  private _replayOnto(from: number, target: TArgs | undefined) {
    const base = this.items;
    const items = this._journal.replay(
      base,
      from,
      target,
      this._insertPlacement(),
    );

    if (!items) return;

    this._replaceItems(items);
    if (items.length !== base.length)
      this._onCountChanged(items.length - base.length);
  }

  /** Основа — список до загрузки (с его пагинацией), к ней — журнал. */
  private _restoreList(
    first: IFirstLoad<TItem, TArgs>,
    target: TArgs | undefined,
  ) {
    first.before.restore();
    this._replaceItems(first.before.items);
    this._replayOnto(first.from, target);
  }

  private _fetchFirst(isRefresh: boolean) {
    const args = this._args as TArgs;
    // Цепочка этой загрузки: назначается в onStart — остальные шаги конвейер
    // вызывает только после него (отмена до начала — шаг вытесненного запроса).
    let first!: IFirstLoad<TItem, TArgs>;

    return this._request<TPage, TItem[]>(
      signal => this._requestPage(true, args, signal),
      {
        onStart: () => {
          // Журнал вытесненной подгрузки продолжается: её события — в ответ.
          this._directions.forEach(direction => direction.clear());
          // Цепочка вытеснений помнит список до первой из них.
          if (this._first) this._first.args = args;
          else {
            this._journal.start();
            this._first = {
              args,
              before: this._saveList(),
              from: this._journal.end,
            };
          }
          first = this._first;
          this.status = this._onFirstStart(isRefresh, args)
            ? HolderStatus.Refreshing
            : HolderStatus.Loading;
          this.error = null;
        },
        onSettle: () => {
          this._settledParams = { args };
          this._first = null;
          this._journal.stop();
        },
        onCancel: () => {
          const shown = this._settledParams?.args;

          this._restoreSettled();
          this._args = shown;
          this._restoreList(first, shown);
          this._first = null;
          this._journal.stop();
        },
        onError: error => {
          // Список других аргументов не показывается под новыми: без него
          // и курсор прежнего списка недействителен.
          if (this._settledParams && !isEqual(this._settledParams.args, args)) {
            this._replaceItems([]);
            this._resetPaging();
            // Пустой основе снимок не нужен — журнал всей цепочки.
            this._replayOnto(0, args);
          } else {
            this._restoreList(first, args);
          }
          this._commit(HolderStatus.Error, error);
        },
        onSuccess: page => {
          const items = this._applyFirst(page, args);

          this._replayOnto(0, args);
          this._commit(HolderStatus.Success);

          return items;
        },
      },
    );
  }
}
