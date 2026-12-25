import { DashPathEffect, Path } from "@shopify/react-native-skia";
import React, { FC } from "react";
import { SharedValue, useDerivedValue } from "react-native-reanimated";

import type { SeriesColumns } from "../../core";
import {
  CurveType,
  emptyPath,
  projectLine,
  TrendColorMap,
  TrendCompareMode,
  useChartGeometry,
  useSeriesPath,
  useTrendColor,
} from "../../core";

export interface LineSeriesPathProps {
  seriesId: string;
  seriesShared: SharedValue<SeriesColumns[]>;
  curve: CurveType;
  color: string;
  /** Красить по тренду вместо `color`. */
  colorByTrend: boolean;
  trendCompare: TrendCompareMode;
  /** Цвета для up/down/flat трендов. */
  palette: TrendColorMap;
  strokeWidth: number;
  strokeCap: "butt" | "round" | "square";
  strokeJoin: "miter" | "round" | "bevel";
  /** Паттерн штрихов (px). */
  dashIntervals?: number[];
}

export const LineSeriesPath: FC<LineSeriesPathProps> = ({
  seriesId,
  seriesShared,
  curve,
  color,
  colorByTrend,
  trendCompare,
  palette,
  strokeWidth,
  strokeCap,
  strokeJoin,
  dashIntervals,
}) => {
  const { xScale, yScale } = useChartGeometry();
  const chunk = useSeriesPath(seriesId, curve);
  const path = useDerivedValue(
    () =>
      chunk.value
        ? projectLine(chunk.value, xScale.value, yScale.value)
        : emptyPath(),
    [chunk, xScale, yScale],
  );

  const lineColor = useTrendColor({
    seriesShared,
    seriesId,
    compare: trendCompare,
    enabled: colorByTrend,
    fallback: color,
    palette,
  });

  return (
    <Path
      path={path}
      style="stroke"
      strokeWidth={strokeWidth}
      strokeJoin={strokeJoin}
      strokeCap={strokeCap}
      color={lineColor}
    >
      {dashIntervals && <DashPathEffect intervals={dashIntervals} />}
    </Path>
  );
};
