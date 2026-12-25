import { DerivedValue, useDerivedValue } from "react-native-reanimated";

import { useChartGeometry } from "../context";
import {
  ChartTickMode,
  computeTicks,
  divisionTicks,
  TickSet,
} from "../ticks/axis-ticks";
import type { ChartYAxisId } from "../types";

/**
 * Деления оси Y. Когда оси выровнены, — по общим интервалам: линия сетки
 * стоит у подписей обеих осей.
 */
export const useYAxisTicks = (
  axis: ChartYAxisId,
  mode: ChartTickMode,
  count: number,
  extend = 0,
): DerivedValue<TickSet> => {
  const { yScales, yDivisions } = useChartGeometry();
  const scale = yScales[axis];
  const divisions = mode === "nice" ? yDivisions?.[axis] : undefined;

  return useDerivedValue(() => {
    const aligned = divisions ? divisions.value : null;

    return aligned
      ? divisionTicks(aligned, count)
      : computeTicks(scale.value, mode, count, extend);
  }, [divisions, scale, mode, count, extend]);
};
