import { action, computed, makeObservable, observable } from "mobx";

import {
  type HolderError,
  type IHolderError,
  RequestStatus,
} from "../holder.types";

/**
 * Состояние подгрузки в одном направлении списка (старые, новые): свой статус
 * и ошибка, не скрывающие загруженное.
 */
export class DirectionalRequest<TError extends IHolderError = IHolderError> {
  status = RequestStatus.Idle;
  error: HolderError<TError> | null = null;

  constructor() {
    makeObservable(this, {
      status: observable,
      error: observable.ref,

      isLoading: computed,
      isError: computed,

      start: action,
      succeed: action,
      fail: action,
      cancel: action,
      clear: action,
    });
  }

  get isLoading() {
    return this.status === RequestStatus.Loading;
  }

  get isError() {
    return this.status === RequestStatus.Error;
  }

  start() {
    this.status = RequestStatus.Loading;
    this.error = null;
  }

  succeed() {
    this.status = RequestStatus.Success;
  }

  fail(error: HolderError<TError>) {
    this.status = RequestStatus.Error;
    this.error = error;
  }

  /** Подгрузка отменена: ошибка прежней подгрузки остаётся. */
  cancel() {
    this.status = RequestStatus.Idle;
  }

  /** Исходное состояние: новый список. */
  clear() {
    this.status = RequestStatus.Idle;
    this.error = null;
  }
}
