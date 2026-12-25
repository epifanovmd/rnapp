import { type IHolderError } from "../holder.types";
import { refetchHolder } from "../react/refetch-holder";
import { useHolder } from "../react/use-holder";
import { useLatestCallback } from "../react/use-latest";
import {
  type IQueryEffectOptions,
  useQueryEffect,
} from "../react/use-query-effect";
import { FeedHolder, type IFeedHolderOptions } from "./feed-holder";

export interface IUseFeedOptions<
  TItem,
  TArgs = void,
  TError extends IHolderError = IHolderError,
>
  extends
    IFeedHolderOptions<TItem, TArgs, TError>,
    IQueryEffectOptions<TArgs> {}

/** Лента по серверному курсору на жизнь компонента. */
export const useFeed = <
  TItem,
  TArgs = void,
  TError extends IHolderError = IHolderError,
>(
  options: IUseFeedOptions<TItem, TArgs, TError> = {},
): FeedHolder<TItem, TArgs, TError> => {
  const queryFn = useLatestCallback(options.queryFn, "[useFeed] queryFn");
  const holder = useHolder(
    () =>
      new FeedHolder<TItem, TArgs, TError>({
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
