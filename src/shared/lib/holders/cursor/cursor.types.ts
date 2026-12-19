import {
  type IApiResponse,
  type IHolderError,
  type IRequestContext,
} from "../holder.types";

/** Окно ленты: элементы в порядке `sort` (первым — самый новый) и наличие соседних. */
export interface ICursorWindow<TItem> {
  items: TItem[];
  /** Есть более старые элементы. */
  hasMore: boolean;
  /** Есть более новые элементы: окно отстало от начала ленты. */
  hasNewer: boolean;
}

/** Запрос окна: ключ ленты (чат), направление и размер. */
export interface ICursorRequest extends IRequestContext {
  key: string;
  /** Старше элемента с этим ключом. */
  before?: string;
  /** Новее элемента с этим ключом. */
  after?: string;
  /** Окно вокруг элемента (переход к сообщению). */
  around?: string;
  limit: number;
}

export type CursorWindowQueryFn<
  TItem,
  TError extends IHolderError = IHolderError,
> = (
  request: ICursorRequest,
) => Promise<IApiResponse<ICursorWindow<TItem>, TError>>;
