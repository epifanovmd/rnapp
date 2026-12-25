import { type IHolderError } from "../holder.types";
import { refetchHolder } from "../react/refetch-holder";
import { useHolder } from "../react/use-holder";
import { useLatestCallback } from "../react/use-latest";
import {
  type IQueryEffectOptions,
  useQueryEffect,
} from "../react/use-query-effect";
import { EntityHolder, type IEntityHolderOptions } from "./entity-holder";

export interface IUseEntityOptions<
  TData,
  TArgs = void,
  TError extends IHolderError = IHolderError,
>
  extends
    IEntityHolderOptions<TData, TArgs, TError>,
    IQueryEffectOptions<TArgs> {}

/**
 * Сущность на жизнь компонента. Возвращает холдер (стабильная ссылка,
 * методы привязаны); `queryFn` — функция последнего рендера.
 */
export const useEntity = <
  TData,
  TArgs = void,
  TError extends IHolderError = IHolderError,
>(
  options: IUseEntityOptions<TData, TArgs, TError> = {},
): EntityHolder<TData, TArgs, TError> => {
  const queryFn = useLatestCallback(options.queryFn, "[useEntity] queryFn");
  const holder = useHolder(
    () =>
      new EntityHolder<TData, TArgs, TError>({
        queryFn,
        initialData: options.initialData,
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
