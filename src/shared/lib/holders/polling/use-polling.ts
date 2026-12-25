import { type IHolderError } from "../holder.types";
import { useHolder } from "../react/use-holder";
import { useLatestCallback } from "../react/use-latest";
import {
  type IQueryEffectOptions,
  useQueryEffect,
} from "../react/use-query-effect";
import { type IPollingHolderOptions, PollingHolder } from "./polling-holder";

export interface IUsePollingOptions<
  TData,
  TArgs = void,
  TError extends IHolderError = IHolderError,
>
  extends
    IPollingHolderOptions<TData, TArgs, TError>,
    IQueryEffectOptions<TArgs> {}

/**
 * Опрос на жизнь компонента: идёт, пока включён (`watch` или `autoLoad`,
 * `enabled`). `interval` и `activity` читаются при создании.
 */
export const usePolling = <
  TData,
  TArgs = void,
  TError extends IHolderError = IHolderError,
>(
  options: IUsePollingOptions<TData, TArgs, TError> = {},
): PollingHolder<TData, TArgs, TError> => {
  const queryFn = useLatestCallback(options.queryFn, "[usePolling] queryFn");
  const holder = useHolder(
    () =>
      new PollingHolder<TData, TArgs, TError>({
        queryFn,
        initialData: options.initialData,
        structuralSharing: options.structuralSharing,
        interval: options.interval,
        activity: options.activity,
      }),
  );

  useQueryEffect(
    {
      start: holder.start,
      stop: holder.stop,
      refetch: () => !holder.isIdle && holder.refetch(),
    },
    options,
  );

  return holder;
};
