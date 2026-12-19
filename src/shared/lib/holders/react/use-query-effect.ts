import { useEffect } from "react";

import { type RefetchTrigger } from "../holder.types";
import { useLatestRef } from "./use-latest";
import { useStructuralValue } from "./use-structural-value";

/** Когда хук холдера грузит сам. Без `watch` и `autoLoad` — только явный вызов. */
export interface IQueryEffectOptions<TArgs> {
  /**
   * Аргументы запроса: загрузка при монтировании и при их изменении (сравнение
   * структурное — несколько значений передаются объектом). Значения — данные:
   * функции в сравнении не участвуют (смена функции загрузку не перезапускает).
   */
  watch?: [TArgs] extends [void] ? never : [TArgs];
  /** `false` — не грузить автоматически; идущий запрос (в том числе ручной) отменяется. */
  enabled?: boolean;
  /** Загрузить при монтировании запрос без аргументов. */
  autoLoad?: [TArgs] extends [void] ? boolean : never;
  /**
   * События фонового перезапроса; читаются при включении. Срабатывают, если
   * холдер уже загружался (не `Idle`): идущий запрос перезапускается. У
   * `usePolling` — `PollingHolder.refetch()`: во время паузы, отложенной
   * загрузки или идущего запроса событие пропускается.
   */
  refetchOn?: readonly RefetchTrigger[];
}

interface IQueryEffectTarget<TArgs> {
  /** Запуск по аргументам: стабильная ссылка. */
  start: (args: TArgs) => unknown;
  /** Остановка при выключении, смене аргументов и размонтировании. */
  stop: () => void;
  /** Перезапрос по событию; получает текущие аргументы `watch`. */
  refetch: (args: TArgs) => unknown;
}

/** Жизненный цикл загрузки холдера в компоненте. */
export const useQueryEffect = <TArgs>(
  { start, stop, refetch }: IQueryEffectTarget<TArgs>,
  { watch, enabled = true, autoLoad, refetchOn }: IQueryEffectOptions<TArgs>,
): void => {
  const isWatching = watch !== undefined;
  // Без `watch` запрос без аргументов: `TArgs = void`.
  const args = useStructuralValue(watch?.[0]) as TArgs;
  const isActive = enabled && (isWatching || Boolean(autoLoad));
  const refetchRef = useLatestRef(refetch);
  const argsRef = useLatestRef(args);
  const triggersRef = useLatestRef(refetchOn);

  useEffect(() => {
    if (!isActive) return;

    start(args);

    return stop;
  }, [isActive, args, start, stop]);

  // Размонтирование и выключение отменяют и запрос, запущенный вручную.
  useEffect(() => stop, [stop]);
  useEffect(() => {
    if (!enabled) stop();
  }, [enabled, stop]);

  useEffect(() => {
    const triggers = triggersRef.current;

    if (!isActive || !triggers) return;

    const unsubscribes = triggers.map(trigger =>
      trigger(() => refetchRef.current(argsRef.current)),
    );

    return () => unsubscribes.forEach(unsubscribe => unsubscribe());
  }, [isActive, triggersRef, refetchRef, argsRef]);
};
