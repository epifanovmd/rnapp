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
import { LineGapBridges } from "./LineGapBridges";
import type { LineGapStyle } from "./types";

export interface LineSeriesPathProps {
  seriesId: string;
  seriesShared: SharedValue<SeriesColumns[]>;
  curve: CurveType;
  /** Вести линию через разрывы. */
  connectGaps: boolean;
  /** Вид отрезков через разрывы; без него они не рисуются. */
  gapStyle?: LineGapStyle;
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
  connectGaps,
  gapStyle,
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
  const chunk = useSeriesPath(seriesId, { curve, connectGaps });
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
    <>
      {gapStyle && (
        <LineGapBridges
          chunk={chunk}
          gapStyle={gapStyle}
          color={lineColor}
          strokeWidth={strokeWidth}
        />
      )}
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
    </>
  );
};
