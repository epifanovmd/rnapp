import { useAnimatedReaction } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { useChartGesture } from "../context";

/**
 * Нажатие по элементу слоя. `hitTest` (worklet) возвращает индекс элемента под
 * касанием или -1; попадание приходит в `onHit` на JS. Обе функции —
 * мемоизированные.
 */
export const useChartTapEffect = (
  hitTest: (x: number, y: number) => number,
  onHit: (index: number) => void,
  enabled: boolean,
): void => {
  const { tap } = useChartGesture();

  useAnimatedReaction(
    () => tap.value,
    (next, previous) => {
      if (!enabled || !next || next === previous) return;

      const index = hitTest(next.x, next.y);

      if (index >= 0) scheduleOnRN(onHit, index);
    },
    [tap, hitTest, onHit, enabled],
  );
};
