/** Статус запроса холдера чтения. */
export enum HolderStatus {
  Idle = "idle",
  Loading = "loading",
  /** Фоновая перезагрузка: прежние данные остаются видны. */
  Refreshing = "refreshing",
  Success = "success",
  Error = "error",
}

/** Статус операции без фоновой перезагрузки: мутация, дозагрузка страницы. */
export enum RequestStatus {
  Idle = "idle",
  Loading = "loading",
  Success = "success",
  Error = "error",
}

export interface IHolderError {
  message: string;
  status?: number;
  code?: string | number;
  details?: unknown;
  /** Запрос отменён — не ошибка для UI (см. `ApiError.isCanceled`). */
  isCanceled?: boolean;
}

/** Ответ API без исключений: данные или ошибка. */
export interface IApiResponse<
  TData = unknown,
  TError extends IHolderError = IHolderError,
> {
  data?: TData | null;
  error?: TError | null;
}

/**
 * Ошибка холдера: из ответа API (`TError`) или из брошенного исключения —
 * у него только базовая форма `IHolderError`.
 */
export type HolderError<TError extends IHolderError = IHolderError> =
  TError | IHolderError;

/** Итог вызова холдера. `isCanceled` — ответ не применён: отменён или устарел. */
export interface IHolderResult<
  TData,
  TError extends IHolderError = IHolderError,
> {
  data: TData | null;
  error: HolderError<TError> | null;
  isCanceled: boolean;
}

/** Контекст запроса: сигнал отмены передаётся в API-вызов (`{ signal }`). */
export interface IRequestContext {
  readonly signal: AbortSignal;
}

/** Промис запроса с необязательной отменой (`CancelablePromise` http-клиента). */
export type CancellablePromise<T = unknown> = Promise<T> & {
  cancel?: () => void;
};

/**
 * Запрос сущности или списка по аргументам. Аргументы неизменяемы: изменённый
 * на месте объект неотличим от прежнего (холдер сравнивает аргументы по
 * значению с запомненными) — на каждое изменение передаётся новый объект.
 */
export type QueryFn<
  TData,
  TArgs = void,
  TError extends IHolderError = IHolderError,
> = (
  args: TArgs,
  context: IRequestContext,
) => Promise<IApiResponse<TData, TError>>;

/** Страница по смещению: совпадает с формой ответов `{ items, total }`. */
export interface IOffsetPage<TItem> {
  items: TItem[];
  /** Всего элементов; без него конец списка — по неполной странице. */
  total?: number;
}

/** Страница постраничного списка: без общего числа номер страницы не определён. */
export interface ITotalPage<TItem> extends IOffsetPage<TItem> {
  total: number;
}

export interface IOffsetContext extends IRequestContext {
  readonly offset: number;
  readonly limit: number;
}

/** Запрос страницы по смещению. */
export type OffsetQueryFn<
  TItem,
  TArgs = void,
  TError extends IHolderError = IHolderError,
> = (
  page: IOffsetContext,
  args: TArgs,
) => Promise<IApiResponse<IOffsetPage<TItem>, TError>>;

/** Запрос страницы постраничного списка: ответ с обязательным `total`. */
export type PagedQueryFn<
  TItem,
  TArgs = void,
  TError extends IHolderError = IHolderError,
> = (
  page: IOffsetContext,
  args: TArgs,
) => Promise<IApiResponse<ITotalPage<TItem>, TError>>;

/** Страница по непрозрачному серверному курсору. */
export interface ICursorPage<TItem> {
  items: TItem[];
  /** Курсор следующей страницы; `null` — страниц больше нет. */
  nextCursor: string | null;
}

export interface ICursorContext extends IRequestContext {
  /** `null` — первая страница. */
  readonly cursor: string | null;
  readonly limit: number;
}

/** Запрос страницы по курсору. */
export type CursorQueryFn<
  TItem,
  TArgs = void,
  TError extends IHolderError = IHolderError,
> = (
  page: ICursorContext,
  args: TArgs,
) => Promise<IApiResponse<ICursorPage<TItem>, TError>>;

/** Ключ элемента списка. */
export type ItemKey = string | number;

export interface IStructuralSharingOptions {
  /**
   * Сохранять ссылки на данные, не изменившиеся по содержимому: повторный
   * ответ с теми же данными не перерисовывает экран. `false` — не сравнивать
   * (очень большие данные). По умолчанию `true`.
   */
  structuralSharing?: boolean;
}

/** Общие опции холдеров-списков. */
export interface IListHolderOptions<TItem> extends IStructuralSharingOptions {
  /** Ключ элемента: поиск, обновление и удаление по ключу, списки без дублей. */
  keyExtractor?: (item: TItem) => ItemKey;
}

/** Элемент по ключу или по условию. */
export type ItemMatcher<TItem> = ItemKey | ((item: TItem) => boolean);

/**
 * Источник события для перезапроса: подписка, возвращающая отписку.
 * Например, `callback => network.onOnline(callback)`.
 */
export type RefetchTrigger = (callback: () => void) => () => void;

/**
 * Активность приложения (вкладка видима, приложение на переднем плане).
 * Структурно совпадает с `IAppStateService`.
 */
export interface IActivitySource {
  readonly isActive: boolean;
  onChange(callback: (isActive: boolean) => void): () => void;
}

export const isCancelError = (error: unknown): boolean =>
  typeof error === "object" &&
  error !== null &&
  (error as { isCanceled?: unknown }).isCanceled === true;

const readField = (source: object, key: string): unknown =>
  (source as Record<string, unknown>)[key];

/** Брошенное значение → `IHolderError`: сообщение, статус и код сохраняются. */
export const toHolderError = (error: unknown): IHolderError => {
  if (typeof error === "string") return { message: error };

  if (typeof error === "object" && error !== null) {
    const message = readField(error, "message");
    const status = readField(error, "status");
    const code = readField(error, "code");

    if (typeof message === "string") {
      return {
        message,
        status: typeof status === "number" ? status : undefined,
        code:
          typeof code === "string" || typeof code === "number"
            ? code
            : undefined,
      };
    }
  }

  return { message: "Unknown error", details: error };
};
