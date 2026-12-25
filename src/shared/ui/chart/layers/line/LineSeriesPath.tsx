import { DashPathEffect, Group, Path } from "@shopify/react-native-skia";
import React, { FC } from "react";
import { SharedValue, useDerivedValue } from "react-native-reanimated";

import type { SeriesColumns } from "../../core";
import {
  CurveType,
  emptyPath,
  joinPaths,
  projectLine,
  projectLowLine,
  TrendColorMap,
  TrendCompareMode,
  useChartGeometry,
  useSeriesOpacity,
  useSeriesPath,
  useSeriesYScale,
  useTrendColor,
} from "../../core";
import { LineGapBridges } from "./LineGapBridges";
import { LinePoints } from "./LinePoints";
import type { LineGapStyle, LinePointsStyle } from "./types";

export interface LineSeriesPathProps {
  seriesId: string;
  seriesShared: SharedValue<SeriesColumns[]>;
  curve: CurveType;
  /** Вести линию через разрывы. */
  connectGaps: boolean;
  /** Вид отрезков через разрывы; без него они не рисуются. */
  gapStyle?: LineGapStyle;
  /** Кружки на точках; без него не рисуются. */
  points?: LinePointsStyle;
  /** Рисовать и нижнюю границу. */
  showLow: boolean;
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
  points,
  showLow,
  color,
  colorByTrend,
  trendCompare,
  palette,
  strokeWidth,
  strokeCap,
  strokeJoin,
  dashIntervals,
}) => {
  const { xScale } = useChartGeometry();
  const yScale = useSeriesYScale(seriesId);
  const opacity = useSeriesOpacity(seriesId);
  const chunk = useSeriesPath(seriesId, { curve, connectGaps });
  const path = useDerivedValue(() => {
    if (!chunk.value) return emptyPath();

    const line = projectLine(chunk.value, xScale.value, yScale.value);

    return showLow
      ? joinPaths(line, projectLowLine(chunk.value, xScale.value, yScale.value))
      : line;
  }, [chunk, xScale, yScale, showLow]);

  const lineColor = useTrendColor({
    seriesShared,
    seriesId,
    compare: trendCompare,
    enabled: colorByTrend,
    fallback: color,
    palette,
  });

  return (
    <Group opacity={opacity}>
      {gapStyle && (
        <LineGapBridges
          seriesId={seriesId}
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
      {points && (
        <LinePoints seriesId={seriesId} lineColor={lineColor} {...points} />
      )}
    </Group>
  );
};
