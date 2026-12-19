import { type IHolderError } from "../holder.types";
import { useHolder } from "../react/use-holder";
import { useLatestCallback, useLatestRef } from "../react/use-latest";
import {
  type IKeyedMutationHolderOptions,
  KeyedMutationHolder,
} from "./keyed-mutation-holder";
import { latestCallbacks } from "./latest-callbacks";

/**
 * Мутация со статусом по ключу на жизнь компонента; `keyOf` и
 * `rollbackOnCancel` читаются при создании.
 */
export const useKeyedMutation = <
  TArgs,
  TData = void,
  TError extends IHolderError = IHolderError,
>(
  options: IKeyedMutationHolderOptions<TArgs, TData, TError>,
): KeyedMutationHolder<TArgs, TData, TError> => {
  const mutationFn = useLatestCallback(
    options.mutationFn,
    "[useKeyedMutation] mutationFn",
  );
  const optionsRef = useLatestRef(options);

  return useHolder(
    () =>
      new KeyedMutationHolder<TArgs, TData, TError>({
        keyOf: options.keyOf,
        mutationFn,
        rollbackOnCancel: options.rollbackOnCancel,
        ...latestCallbacks(optionsRef),
      }),
  );
};
