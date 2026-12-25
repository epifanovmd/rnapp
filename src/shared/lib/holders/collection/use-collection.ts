import { type IHolderError } from "../holder.types";
import { refetchHolder } from "../react/refetch-holder";
import { useHolder } from "../react/use-holder";
import { useLatestCallback } from "../react/use-latest";
import {
  type IQueryEffectOptions,
  useQueryEffect,
} from "../react/use-query-effect";
import {
  CollectionHolder,
  type ICollectionHolderOptions,
} from "./collection-holder";

export interface IUseCollectionOptions<
  TItem,
  TArgs = void,
  TError extends IHolderError = IHolderError,
>
  extends
    ICollectionHolderOptions<TItem, TArgs, TError>,
    IQueryEffectOptions<TArgs> {}

/** Список на жизнь компонента. Возвращает холдер (стабильная ссылка). */
export const useCollection = <
  TItem,
  TArgs = void,
  TError extends IHolderError = IHolderError,
>(
  options: IUseCollectionOptions<TItem, TArgs, TError> = {},
): CollectionHolder<TItem, TArgs, TError> => {
  const queryFn = useLatestCallback(options.queryFn, "[useCollection] queryFn");
  const holder = useHolder(
    () =>
      new CollectionHolder<TItem, TArgs, TError>({
        queryFn,
        keyExtractor: options.keyExtractor,
        structuralSharing: options.structuralSharing,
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
