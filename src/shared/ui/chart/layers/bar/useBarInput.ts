import { useMemo } from "react";
import { DerivedValue, useDerivedValue } from "react-native-reanimated";

import {
  SeriesColumns,
  useChartGeometry,
  useChartSeries,
  useSeriesYScale,
  useSyncedSharedValue,
} from "../../core";
import { computeBaselineY } from "../../scales";
import type { BarPalette } from "./bar-colors";
import type { BarSlot } from "./bar-groups";
import { BarSizing, resolveBarFrame } from "./bar-layout";
import { BarAggregate, buildBarLevels } from "./bar-levels";
import type { BarPathInput } from "./build-bar-path";

const NO_COLUMNS: SeriesColumns["levels"][number] = {
  xs: new Float64Array(0),
  ys: new Float64Array(0),
};

export interface BarInputOptions {
  groupCount: number;
  sizing: BarSizing;
  aggregate: BarAggregate;
  baseline?: number;
  radius: number;
}

/** Всё для путей столбцов серии на текущем кадре; `null` — рисовать нечего. */
export const useBarInput = (
  { series, groupIndex, isOuter }: BarSlot,
  palette: BarPalette,
  { groupCount, sizing, aggregate, baseline, radius }: BarInputOptions,
): DerivedValue<BarPathInput | null> => {
  const { columns, interval } = useChartSeries();
  const { xScale } = useChartGeometry();
  const yScale = useSeriesYScale(series.id);
  const points =
    columns.find(item => item.id === series.id)?.levels[0] ?? NO_COLUMNS;
  const levels = useSyncedSharedValue(
    useMemo(
      () => buildBarLevels(points, aggregate, palette.indexes),
      [points, aggregate, palette.indexes],
    ),
  );
  const cornerRadius = isOuter ? radius : 0;

  return useDerivedValue(() => {
    const frame = resolveBarFrame(
      levels.value,
      xScale.value,
      interval,
      groupIndex,
      groupCount,
      sizing,
    );

    return frame
      ? {
          level: levels.value[frame.level],
          frame,
          xScale: xScale.value,
          yScale: yScale.value,
          baselineY: computeBaselineY(yScale.value, baseline),
          radius: cornerRadius,
        }
      : null;
  }, [
    levels,
    xScale,
    yScale,
    interval,
    groupIndex,
    groupCount,
    sizing,
    baseline,
    cornerRadius,
  ]);
};
