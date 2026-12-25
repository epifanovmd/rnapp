import { useCallback, useEffect, useRef } from "react";
import { DerivedValue, useAnimatedReaction } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { sameIndices } from "./same-indices";

const NO_INDICES: number[] = [];

/**
 * JS-колбэк на смену индексов активных точек — без React-рендера: коммит
 * внутри `Canvas` заставляет Skia перезаписать его целиком, на скрабе — на
 * каждой точке. Вызывается и при смене самого `effect` (данные, форматтер) —
 * с последними индексами. `effect` — мемоизированный.
 */
export const useIndicesEffect = (
  indices: DerivedValue<number[]>,
  effect: (indices: number[]) => void,
  enabled = true,
): void => {
  const lastRef = useRef(NO_INDICES);
  const effectRef = useRef(effect);

  const handleChange = useCallback((next: number[]) => {
    lastRef.current = next;
    effectRef.current(next);
  }, []);

  useEffect(() => {
    effectRef.current = effect;
    if (enabled) effect(lastRef.current);
  }, [effect, enabled]);

  useAnimatedReaction(
    () => indices.value,
    (next, previous) => {
      if (!enabled || sameIndices(next, previous)) return;
      // Первый прогон без касания: `effect` уже вызван при монтировании.
      if (!previous && !next.some(index => index >= 0)) return;

      scheduleOnRN(handleChange, next);
    },
    [indices, enabled, handleChange],
  );
};
