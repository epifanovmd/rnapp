import { computed, makeObservable } from "mobx";

import { type IHolderError } from "../holder.types";

/** Минимум холдера для агрегации: подходит любой холдер модуля. */
export interface IHolderLike {
  isLoading: boolean;
  isBusy?: boolean;
  isRefreshing?: boolean;
  isError: boolean;
  isSuccess: boolean;
  error: IHolderError | null;
}

/** Сводный статус нескольких холдеров (экран из нескольких запросов). */
export class CombinedHolder {
  private readonly _holders: readonly IHolderLike[];

  constructor(holders: readonly IHolderLike[]) {
    this._holders = holders;

    makeObservable(this, {
      isLoading: computed,
      isRefreshing: computed,
      isBusy: computed,
      isError: computed,
      isSuccess: computed,
      errors: computed,
      firstError: computed,
    });
  }

  get isLoading(): boolean {
    return this._holders.some(holder => holder.isLoading);
  }

  get isRefreshing(): boolean {
    return this._holders.some(holder => holder.isRefreshing ?? false);
  }

  get isBusy(): boolean {
    return this._holders.some(holder => holder.isBusy ?? holder.isLoading);
  }

  get isError(): boolean {
    return this._holders.some(holder => holder.isError);
  }

  /** Все холдеры загружены успешно. */
  get isSuccess(): boolean {
    return this._holders.every(holder => holder.isSuccess);
  }

  get errors(): IHolderError[] {
    return this._holders
      .map(holder => holder.error)
      .filter((error): error is IHolderError => error !== null);
  }

  get firstError(): IHolderError | null {
    return this.errors[0] ?? null;
  }
}
