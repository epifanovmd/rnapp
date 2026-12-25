import { type IHolderError } from "../holder.types";
import { refetchHolder } from "../react/refetch-holder";
import { useHolder } from "../react/use-holder";
import { useLatestCallback } from "../react/use-latest";
import {
  type IQueryEffectOptions,
  useQueryEffect,
} from "../react/use-query-effect";
import { type IInfiniteHolderOptions, InfiniteHolder } from "./infinite-holder";

export interface IUseInfiniteOptions<
  TItem,
  TArgs = void,
  TError extends IHolderError = IHolderError,
>
  extends
    IInfiniteHolderOptions<TItem, TArgs, TError>,
    IQueryEffectOptions<TArgs> {}

/** Бесконечный список по смещению на жизнь компонента. */
export const useInfinite = <
  TItem,
  TArgs = void,
  TError extends IHolderError = IHolderError,
>(
  options: IUseInfiniteOptions<TItem, TArgs, TError> = {},
): InfiniteHolder<TItem, TArgs, TError> => {
  const queryFn = useLatestCallback(options.queryFn, "[useInfinite] queryFn");
  const holder = useHolder(
    () =>
      new InfiniteHolder<TItem, TArgs, TError>({
        queryFn,
        keyExtractor: options.keyExtractor,
        structuralSharing: options.structuralSharing,
        pageSize: options.pageSize,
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
