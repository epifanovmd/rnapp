import { type IHolderError } from "../holder.types";
import { refetchHolder } from "../react/refetch-holder";
import { useHolder } from "../react/use-holder";
import { useLatestCallback } from "../react/use-latest";
import {
  type IQueryEffectOptions,
  useQueryEffect,
} from "../react/use-query-effect";
import { CursorHolder, type ICursorHolderOptions } from "./cursor-holder";

export interface IUseCursorOptions<
  TItem,
  TError extends IHolderError = IHolderError,
>
  extends ICursorHolderOptions<TItem, TError>, IQueryEffectOptions<string> {}

/**
 * Двунаправленная лента на жизнь компонента: `watch: [key]` — ключ ленты
 * (чат). `keyExtractor`, `sort`, `limit`, `pageLimit` читаются при создании.
 */
export const useCursor = <TItem, TError extends IHolderError = IHolderError>(
  options: IUseCursorOptions<TItem, TError>,
): CursorHolder<TItem, TError> => {
  const queryFn = useLatestCallback(options.queryFn, "[useCursor] queryFn");
  const holder = useHolder(
    () =>
      new CursorHolder<TItem, TError>({
        queryFn,
        keyExtractor: options.keyExtractor,
        structuralSharing: options.structuralSharing,
        sort: options.sort,
        limit: options.limit,
        pageLimit: options.pageLimit,
      }),
  );

  useQueryEffect(
    {
      start: holder.load,
      stop: holder.cancel,
      refetch: key => refetchHolder(holder, key),
    },
    options,
  );

  return holder;
};
