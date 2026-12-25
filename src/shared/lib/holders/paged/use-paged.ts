import { type IHolderError } from "../holder.types";
import { refetchHolder } from "../react/refetch-holder";
import { useHolder } from "../react/use-holder";
import { useLatestCallback } from "../react/use-latest";
import {
  type IQueryEffectOptions,
  useQueryEffect,
} from "../react/use-query-effect";
import { type IPagedHolderOptions, PagedHolder } from "./paged-holder";

export interface IUsePagedOptions<
  TItem,
  TArgs = void,
  TError extends IHolderError = IHolderError,
>
  extends
    IPagedHolderOptions<TItem, TArgs, TError>,
    IQueryEffectOptions<TArgs> {}

/**
 * Постраничный список на жизнь компонента. Смена `watch` возвращает на первую
 * страницу. `pageSize` и `initialPage` читаются при создании.
 */
export const usePaged = <
  TItem,
  TArgs = void,
  TError extends IHolderError = IHolderError,
>(
  options: IUsePagedOptions<TItem, TArgs, TError> = {},
): PagedHolder<TItem, TArgs, TError> => {
  const queryFn = useLatestCallback(options.queryFn, "[usePaged] queryFn");
  const holder = useHolder(
    () =>
      new PagedHolder<TItem, TArgs, TError>({
        queryFn,
        keyExtractor: options.keyExtractor,
        structuralSharing: options.structuralSharing,
        pageSize: options.pageSize,
        initialPage: options.initialPage,
      }),
  );

  useQueryEffect(
    {
      start: holder.load,
      stop: holder.cancel,
      refetch: args => refetchHolder(holder, args),
    },
    options,
  );

  return holder;
};
