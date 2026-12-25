import { LinearGradient, Path, vec } from "@shopify/react-native-skia";
import React, { FC } from "react";
import { SharedValue, useDerivedValue } from "react-native-reanimated";

import type { SeriesColumns } from "../../core";
import {
  CurveType,
  emptyPath,
  projectArea,
  TrendColorMap,
  TrendCompareMode,
  useChartGeometry,
  useSeriesOpacity,
  useSeriesPath,
  useSeriesYScale,
  useTrendColor,
  withOpacity,
} from "../../core";
import { computeBaselineY } from "../../scales";

export interface AreaSeriesPathProps {
  seriesId: string;
  seriesShared: SharedValue<SeriesColumns[]>;
  curve: CurveType;
  /** Вести область через разрывы. */
  connectGaps: boolean;
  /** Значение, от которого закрывается область (по умолчанию — 0 в пределах домена). */
  baseline?: number;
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
  baseline,
  color,
  colorByTrend,
  trendCompare,
  palette,
  opacity: opacityProp,
  gradient,
  gradientTop,
  gradientBottom,
}) => {
  const opacity = opacityProp * useSeriesOpacity(seriesId);
  const { xScale } = useChartGeometry();
  const yScale = useSeriesYScale(seriesId);
  const baselineY = useDerivedValue(
    () => computeBaselineY(yScale.value, baseline),
    [yScale, baseline],
  );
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
