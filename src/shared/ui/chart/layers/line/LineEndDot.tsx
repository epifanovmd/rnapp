import { Circle, Group, vec } from "@shopify/react-native-skia";
import React, { FC } from "react";
import {
  DerivedValue,
  SharedValue,
  useDerivedValue,
} from "react-native-reanimated";

import type { LinearScale, SeriesColumns } from "../../core";
import {
  isInScaleRange,
  lastValueIndex,
  scaleToRange,
  TrendColorMap,
  TrendCompareMode,
  useSeriesOpacity,
  useSeriesYScale,
  useTrendColor,
} from "../../core";

export interface LineEndDotProps {
  seriesId: string;
  seriesShared: SharedValue<SeriesColumns[]>;
  xScale: DerivedValue<LinearScale>;
  color: string;
  colorByTrend: boolean;
  trendCompare: TrendCompareMode;
  palette: TrendColorMap;
  radius: number;
  fillColor?: string;
  strokeColor?: string;
  strokeWidth: number;
}

/** Точка на последнем значении серии; скрыта, если оно за краем окна. */
export const LineEndDot: FC<LineEndDotProps> = ({
  seriesId,
  seriesShared,
  xScale,
  color,
  colorByTrend,
  trendCompare,
  palette,
  radius,
  fillColor,
  strokeColor,
  strokeWidth,
}) => {
  const yScale = useSeriesYScale(seriesId);
  const lineColor = useTrendColor({
    seriesShared,
    seriesId,
    compare: trendCompare,
    enabled: colorByTrend,
    fallback: color,
    palette,
  });

  const dotColor = useDerivedValue(
    () => fillColor ?? lineColor.value,
    [fillColor, lineColor],
  );

  const point = useDerivedValue(() => {
    const item = seriesShared.value.find(
      candidate => candidate.id === seriesId,
    );
    const columns = item?.levels[0];
    const last = columns ? lastValueIndex(columns.ys) : -1;

    if (!columns || last < 0) {
      return null;
    }

    const x = scaleToRange(xScale.value, columns.xs[last]);

    return isInScaleRange(xScale.value, x, 1)
      ? { x, y: scaleToRange(yScale.value, columns.ys[last]) }
      : null;
  }, [seriesShared, seriesId, xScale, yScale]);

  const center = useDerivedValue(
    () => (point.value ? vec(point.value.x, point.value.y) : vec(0, 0)),
    [point],
  );
  const seriesOpacity = useSeriesOpacity(seriesId);
  const opacity = useDerivedValue(
    () => (point.value ? seriesOpacity : 0),
    [point, seriesOpacity],
  );

  return (
    <Group opacity={opacity}>
      <Circle c={center} r={radius} color={dotColor} />
      {strokeColor && (
        <Circle
          c={center}
          r={radius}
          style="stroke"
          strokeWidth={strokeWidth}
          color={strokeColor}
        />
      )}
    </Group>
  );
};
