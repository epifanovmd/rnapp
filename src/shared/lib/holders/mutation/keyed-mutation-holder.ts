import { action, computed, makeObservable, observable } from "mobx";

import {
  type HolderError,
  type IHolderError,
  type IHolderResult,
  type ItemKey,
} from "../holder.types";
import { type IMutationHolderOptions, MutationHolder } from "./mutation-holder";

export interface IKeyedMutationHolderOptions<
  TArgs,
  TData,
  TError extends IHolderError = IHolderError,
> extends IMutationHolderOptions<TArgs, TData, TError> {
  /** Ключ вызова: вызовы с разными ключами независимы. */
  keyOf: (args: TArgs) => ItemKey;
}

interface IKeyEntry<TArgs, TData, TError extends IHolderError> {
  holder: MutationHolder<TArgs, TData, TError>;
  /** Идущие вызовы с ключом: последний вызов холдера может уже завершиться. */
  calls: ReadonlySet<object>;
}

/**
 * Мутация со статусом по ключу: удаление или сохранение строки списка, пока
 * другие строки остаются доступны. Ключ занят, пока идёт хотя бы один вызов с
 * ним. Ошибка последнего вызова хранится до следующего вызова с тем же ключом
 * или `reset(key)`; без идущих вызовов и без ошибки ключ освобождается.
 */
export class KeyedMutationHolder<
  TArgs,
  TData = void,
  TError extends IHolderError = IHolderError,
> {
  private readonly _options: IKeyedMutationHolderOptions<TArgs, TData, TError>;
  private readonly _entries = observable.map<
    ItemKey,
    IKeyEntry<TArgs, TData, TError>
  >({}, { deep: false });

  constructor(options: IKeyedMutationHolderOptions<TArgs, TData, TError>) {
    this._options = options;

    makeObservable<this, "_finish">(this, {
      pendingKeys: computed,
      isAnyLoading: computed,

      mutate: action.bound,
      cancel: action.bound,
      reset: action.bound,
      _finish: action.bound,
    });
  }

  /** Ключи идущих вызовов. */
  get pendingKeys(): ItemKey[] {
    return Array.from(this._entries.entries())
      .filter(([, entry]) => entry.calls.size > 0)
      .map(([key]) => key);
  }

  get isAnyLoading() {
    return this.pendingKeys.length > 0;
  }

  isLoading(key: ItemKey): boolean {
    return (this._entries.get(key)?.calls.size ?? 0) > 0;
  }

  errorOf(key: ItemKey): HolderError<TError> | null {
    return this._entries.get(key)?.holder.error ?? null;
  }

  async mutate(args: TArgs): Promise<IHolderResult<TData, TError>> {
    const key = this._options.keyOf(args);
    const { holder, calls } = this._entryFor(key);
    const call = {};

    this._entries.set(key, { holder, calls: new Set([...calls, call]) });

    const result = await holder.mutate(args);

    this._finish(key, holder, call);

    return result;
  }

  /** Отмена вызовов по ключу; без ключа — всех. Ошибка завершённого вызова остаётся. */
  cancel(key?: ItemKey) {
    this._select(key).forEach(([entryKey, entry]) => {
      entry.holder.cancel();
      this._store(entryKey, entry.holder, new Set());
    });
  }

  /** Сброс ошибки и вызовов по ключу; без ключа — всех. */
  reset(key?: ItemKey) {
    this._select(key).forEach(([entryKey, entry]) => {
      entry.holder.reset();
      this._entries.delete(entryKey);
    });
  }

  /** Вызов завершён: убрать его из идущих. Ключ сброшен или отменён — ничего. */
  private _finish(
    key: ItemKey,
    holder: MutationHolder<TArgs, TData, TError>,
    call: object,
  ) {
    const entry = this._entries.get(key);

    if (!entry || entry.holder !== holder || !entry.calls.has(call)) return;

    const calls = new Set(entry.calls);

    calls.delete(call);
    this._store(key, holder, calls);
  }

  /** Запись ключа; без идущих вызовов и без ошибки ключ освобождается. */
  private _store(
    key: ItemKey,
    holder: MutationHolder<TArgs, TData, TError>,
    calls: ReadonlySet<object>,
  ) {
    if (calls.size === 0 && holder.error === null) this._entries.delete(key);
    else this._entries.set(key, { holder, calls });
  }

  private _select(key?: ItemKey) {
    const entries = Array.from(this._entries.entries());

    return key === undefined
      ? entries
      : entries.filter(([entryKey]) => entryKey === key);
  }

  private _entryFor(key: ItemKey): IKeyEntry<TArgs, TData, TError> {
    return (
      this._entries.get(key) ?? {
        holder: new MutationHolder<TArgs, TData, TError>(this._options),
        calls: new Set(),
      }
    );
  }
}
