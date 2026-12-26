import { useCallback } from "react";

import { useControllableState } from "./use-controllable-state";
import { useEvent, useLatestRef } from "./use-latest-ref";

export interface IUseCodeValueOptions {
  /** Длина полного кода. */
  length: number;
  /** Управляемое значение; `undefined` — хук владеет значением сам. */
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  /** Код набран полностью; повторно — только после изменения кода. */
  onComplete?: (value: string) => void;
}

/**
 * Значение кода фиксированной длины. `update` считает новое значение от последнего
 * заданного, поэтому нажатия подряд до ререндера не теряются; без изменения значения
 * колбэки не вызываются. `update` стабилен при любых колбэках вызывающего.
 */
export const useCodeValue = ({
  length,
  value,
  defaultValue = "",
  onChange,
  onComplete,
}: IUseCodeValueOptions): [
  string,
  (updater: (previous: string) => string) => void,
] => {
  const handleChange = useEvent((next: string) => onChange?.(next));
  const handleComplete = useEvent((next: string) => onComplete?.(next));
  const [current, setCurrent] = useControllableState({
    value,
    defaultValue,
    onChange: handleChange,
  });
  const latest = useLatestRef(current);

  const update = useCallback(
    (updater: (previous: string) => string) => {
      const next = updater(latest.current);

      if (next === latest.current) return;

      latest.current = next;
      setCurrent(next);

      if (next.length === length) handleComplete(next);
    },
    [handleComplete, latest, length, setCurrent],
  );

  return [current, update];
};
