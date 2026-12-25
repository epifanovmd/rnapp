import { useTapGesture } from "react-native-gesture-handler";
import { SharedValue, useSharedValue } from "react-native-reanimated";

/** Одиночное нажатие по графику, px. Каждое — новый объект. */
export interface ChartTap {
  x: number;
  y: number;
}

/** Палец, сдвинутый дальше, — уже не нажатие, px. */
const MAX_DISTANCE = 10;

/** Нажатие для слоёв: сам график на него не отвечает — см. `useChartTapEffect`. */
export const useChartTap = (
  enabled: boolean,
): {
  gesture: ReturnType<typeof useTapGesture>;
  tap: SharedValue<ChartTap | null>;
} => {
  const tap = useSharedValue<ChartTap | null>(null);
  const gesture = useTapGesture({
    enabled,
    maxDistance: MAX_DISTANCE,
    onActivate: ({ x, y }) => {
      tap.value = { x, y };
    },
  });

  return { gesture, tap };
};
