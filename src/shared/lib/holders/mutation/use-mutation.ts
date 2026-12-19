import { type IHolderError } from "../holder.types";
import { useHolder } from "../react/use-holder";
import { useLatestCallback, useLatestRef } from "../react/use-latest";
import { latestCallbacks } from "./latest-callbacks";
import { type IMutationHolderOptions, MutationHolder } from "./mutation-holder";

/**
 * Мутация на жизнь компонента. Возвращает холдер: `mutate(args)` — итог
 * `{ data, error, isCanceled }` без исключений; колбэки (и `optimistic`) —
 * последнего рендера, `rollbackOnCancel` читается при создании.
 * Размонтирование вызов не отменяет: запрос на сервере уже идёт.
 */
export const useMutation = <
  TArgs = void,
  TData = void,
  TError extends IHolderError = IHolderError,
>(
  options: IMutationHolderOptions<TArgs, TData, TError> = {},
): MutationHolder<TArgs, TData, TError> => {
  const mutationFn = useLatestCallback(
    options.mutationFn,
    "[useMutation] mutationFn",
  );
  const optionsRef = useLatestRef(options);

  return useHolder(
    () =>
      new MutationHolder<TArgs, TData, TError>({
        mutationFn,
        rollbackOnCancel: options.rollbackOnCancel,
        ...latestCallbacks(optionsRef),
      }),
  );
};
