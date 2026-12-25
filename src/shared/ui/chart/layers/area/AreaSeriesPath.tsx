import { LinearGradient, Path, vec } from "@shopify/react-native-skia";
import React, { FC } from "react";
import {
  DerivedValue,
  SharedValue,
  useDerivedValue,
} from "react-native-reanimated";

import type { SeriesColumns } from "../../core";
import {
  CurveType,
  emptyPath,
  projectArea,
  TrendColorMap,
  TrendCompareMode,
  useChartGeometry,
  useSeriesPath,
  useTrendColor,
  withOpacity,
} from "../../core";

export interface AreaSeriesPathProps {
  seriesId: string;
  seriesShared: SharedValue<SeriesColumns[]>;
  curve: CurveType;
  /** Вести область через разрывы. */
  connectGaps: boolean;
  /** Y-координата базовой линии (px). */
  baselineY: DerivedValue<number>;
  color: string;
  /** Красить по тренду вместо `color`. */
  colorByTrend: boolean;
  trendCompare: TrendCompareMode;
  /** Цвета для up/down/flat трендов. */
  palette: TrendColorMap;
  opacity: number;
  gradient: boolean;
  /** Верхняя граница градиента (px). */
  gradientTop: number;
  /** Нижняя граница градиента (px). */
  gradientBottom: number;
}

export const AreaSeriesPath: FC<AreaSeriesPathProps> = ({
  seriesId,
  seriesShared,
  curve,
  connectGaps,
  baselineY,
  color,
  colorByTrend,
  trendCompare,
  palette,
  opacity,
  gradient,
  gradientTop,
  gradientBottom,
}) => {
  const { xScale, yScale } = useChartGeometry();
  const chunk = useSeriesPath(seriesId, { curve, connectGaps });
  const path = useDerivedValue(
    () =>
      chunk.value
        ? projectArea(chunk.value, xScale.value, yScale.value, baselineY.value)
        : emptyPath(),
    [chunk, xScale, yScale, baselineY],
  );

  const areaColor = useTrendColor({
    seriesShared,
    seriesId,
    compare: trendCompare,
    enabled: colorByTrend,
    fallback: color,
    palette,
  });

  const fillColor = useDerivedValue(
    () => withOpacity(areaColor.value, opacity),
    [areaColor, opacity],
  );

  const gradientColors = useDerivedValue(
    () => [
      withOpacity(areaColor.value, opacity),
      withOpacity(areaColor.value, 0),
    ],
    [areaColor, opacity],
  );

  return (
    <Path path={path} style="fill" color={gradient ? undefined : fillColor}>
      {gradient && (
        <LinearGradient
          start={vec(0, gradientTop)}
          end={vec(0, gradientBottom)}
          colors={gradientColors}
        />
      )}
    </Path>
  );
};
