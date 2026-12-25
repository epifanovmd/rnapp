import { useCallback } from "react";
import { DerivedValue, useDerivedValue } from "react-native-reanimated";

import { useIndicesEffect } from "../interaction/useIndicesEffect";
import type { ActivePoint, IChartSeries } from "../types";

const collectActivePoints = (
  series: IChartSeries[],
  index: number,
): ActivePoint[] | null => {
  if (index < 0) return null;

  const points = series
    .filter(item => item.data[index] !== undefined)
    .map(item => ({ series: item, datum: item.data[index] }));

  return points.length > 0 ? points : null;
};

/** Оповещает `onChange` о смене активных точек первого и второго касания. */
export const useActivePoints = (
  series: IChartSeries[],
  primary: DerivedValue<number[]>,
  secondary: DerivedValue<number[]>,
  onChange?: (
    primary: ActivePoint[] | null,
    secondary: ActivePoint[] | null,
  ) => void,
): void => {
  const pair = useDerivedValue(
    () => [primary.value[0] ?? -1, secondary.value[0] ?? -1],
    [primary, secondary],
  );

  const notify = useCallback(
    (indices: number[]) => {
      onChange?.(
        collectActivePoints(series, indices[0] ?? -1),
        collectActivePoints(series, indices[1] ?? -1),
      );
    },
    [series, onChange],
  );

  useIndicesEffect(pair, notify, onChange !== undefined);
};
