import { isEqual } from "lodash";
import { action, computed, makeObservable, observable } from "mobx";

import {
  type HolderError,
  HolderStatus,
  type IApiResponse,
  type IHolderError,
  type IHolderResult,
  type ItemKey,
  RequestStatus,
} from "../holder.types";
import { BaseListHolder } from "./base-list-holder";
import { diffItems, type ItemChange } from "./item-changes";
import { type IJournalEntry, replayJournal } from "./journal";
import { canceledResult } from "./settle";
import { withoutKnown } from "./without-known";

/** Список до загрузки первой страницы: элементы и восстановление пагинации подкласса. */
interface IListState<TItem> {
  items: TItem[];
  restore: () => void;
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
  loadMoreStatus = RequestStatus.Idle;
  loadMoreError: HolderError<TError> | null = null;

  private _args: TArgs | undefined = undefined;
  /** Идущая загрузка первой страницы; `null` — не грузится. */
  private _first: IFirstLoad<TItem, TArgs> | null = null;
  /**
   * Изменения во время запроса данных по порядку: ответ мог быть собран до
   * них. `null` — запрос не идёт или нет `keyExtractor`.
   */
  private _journal: IJournalEntry<TItem, TArgs>[] | null = null;
  /** Ключ элемента журнала: журнал ведётся только с `keyExtractor`. */
  private readonly _journalKey = (item: TItem) =>
    this._requireKeyExtractor()(item);
  /** Аргументы показанного списка: к ним возвращает отмена; `null` — ещё не грузили. */
  private _settledParams: { args: TArgs | undefined } | null = null;

  constructor(keyExtractor?: (item: TItem) => ItemKey) {
    super(keyExtractor);

    makeObservable<this, "_args">(this, {
      _args: observable.ref,
      loadMoreStatus: observable,
      loadMoreError: observable.ref,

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

  get isLoadingMore() {
    return this.loadMoreStatus === RequestStatus.Loading;
  }

  get isLoadMoreError() {
    return this.loadMoreStatus === RequestStatus.Error;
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

    return this._request<TPage, TItem[]>(
      signal => this._requestPage(false, args, signal),
      {
        onStart: () => {
          this.loadMoreStatus = RequestStatus.Loading;
          this.loadMoreError = null;
          this._onLoadMoreStart(args);
          this._startJournal();
        },
        onSuccess: page => {
          const items = this._applyNext(page);

          this._applyJournal();
          this.loadMoreStatus = RequestStatus.Success;

          return items;
        },
        onError: error => {
          this._journal = null;
          this.loadMoreStatus = RequestStatus.Error;
          this.loadMoreError = error;
        },
        onCancel: () => {
          this._journal = null;
          this.loadMoreStatus = RequestStatus.Idle;
          this._onDirectionalCancel();
        },
      },
    );
  }

  /** Сброс в исходное состояние; идущий запрос отменяется. */
  reset() {
    this._abortActive();
    this._replaceItems([]);
    this._args = undefined;
    this._settledParams = null;
    this._first = null;
    this._journal = null;
    this.loadMoreStatus = RequestStatus.Idle;
    this.loadMoreError = null;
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
    return !this.isLoadingMore;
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

  /** Подгрузка отменена или вытеснена загрузкой первой страницы. */
  protected _onDirectionalCancel() {}

  /** Начало подгрузки: журнал изменений до её ответа. */
  protected _startJournal() {
    this._journal ??= this._keyExtractor ? [] : null;
  }

  /** Ответ подгрузки записан: изменения периода подгрузки — к списку. */
  protected _applyJournal() {
    this._replayOnto(0, this._args);
    this._journal = null;
  }

  /** Подгрузка закончилась без ответа: журнал не нужен. */
  protected _dropJournal() {
    this._journal = null;
  }

  /**
   * Порядок элементов известен (сортировка): место вставок определяет он, а
   * не отсечение по самой поздней найденной в ответе.
   */
  protected _knowsOrder(): boolean {
    return false;
  }

  /**
   * Место вставленных журналом (новые первыми) в оставшемся списке `list`;
   * `base` — основа целиком (границы ответа). По умолчанию — в начале.
   */
  protected _placeInserted(
    list: TItem[],
    inserted: TItem[],
    _base: readonly TItem[],
  ): TItem[] {
    return [...inserted, ...list];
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
      this._journal = null;
      this.loadMoreStatus = RequestStatus.Idle;
      this._onDirectionalCancel();
    }

    write();
    this._args = args;
    this._settledParams = { args };
    // Отмена вернёт к записанному; ответ мог быть собран и до прежних событий.
    if (this._first) {
      this._first.before = this._saveList();
      this._first.from = this._journalEnd();
    }
    this._commit(HolderStatus.Success);
  }

  /**
   * Вставка, не показанная сейчас (событие для отставшего окна), — в журнал
   * идущего запроса: ответ может её не содержать.
   */
  protected _logInsert(item: TItem) {
    if (this._journal)
      this._log(this._journalKey(item), { kind: "insert", item });
  }

  protected override _onLocalChange(
    prev: readonly TItem[],
    next: readonly TItem[],
  ) {
    if (!this._journal) return;

    diffItems(prev, next, this._journalKey).forEach((change, id) =>
      this._log(id, change),
    );
  }

  protected override _onMissingKey(key: ItemKey, change: ItemChange<TItem>) {
    this._log(key, change);
  }

  /** Добавление в конец без дублей по ключу (если ключ задан). */
  protected _appendUnique(items: TItem[]) {
    const keyOf = this._keyExtractor;

    this._replaceItems([
      ...this.items,
      ...(keyOf ? withoutKnown(this.items, items, keyOf) : items),
    ]);
  }

  /** Место в журнале для снимка, сделанного сейчас. */
  private _journalEnd() {
    return this._journal?.length ?? 0;
  }

  private _log(id: unknown, change: ItemChange<TItem>) {
    this._journal?.push({ id, change, args: this._args });
  }

  private _saveList(): IListState<TItem> {
    return { items: this.items, restore: this._savePaging() };
  }

  /**
   * Журнал с места `from` — к текущему списку (основе) для аргументов
   * `target`; счётчики сдвигаются на разницу.
   */
  private _replayOnto(from: number, target: TArgs | undefined) {
    const entries = this._journal?.slice(from) ?? [];

    if (entries.length === 0) return;

    const base = this.items;
    const items = replayJournal({
      base,
      entries,
      args: target,
      cutsEarlier: !this._knowsOrder(),
      idOf: this._journalKey,
      isSameArgs: isEqual,
      place: (list, inserted, range) =>
        this._placeInserted(list, inserted, range),
    });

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
          if (!this._isDirectionalIdle()) this._onDirectionalCancel();
          this.loadMoreStatus = RequestStatus.Idle;
          this.loadMoreError = null;
          // Цепочка вытеснений помнит список до первой из них.
          if (this._first) this._first.args = args;
          else {
            this._startJournal();
            this._first = {
              args,
              before: this._saveList(),
              from: this._journalEnd(),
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
          this._journal = null;
        },
        onCancel: () => {
          const shown = this._settledParams?.args;

          this._restoreSettled();
          this._args = shown;
          this._restoreList(first, shown);
          this._first = null;
          this._journal = null;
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
