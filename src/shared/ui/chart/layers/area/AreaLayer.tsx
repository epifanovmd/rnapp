import { Group } from "@shopify/react-native-skia";
import React, { useMemo } from "react";
import { useDerivedValue } from "react-native-reanimated";

import type { ChartLayerComponent } from "../../core";
import {
  DEFAULT_TREND_DOWN_COLOR,
  DEFAULT_TREND_NEUTRAL_COLOR,
  DEFAULT_TREND_UP_COLOR,
  selectSeries,
  TrendColorMap,
  TrendCompareMode,
  useChartGeometry,
  useChartSeries,
} from "../../core";
import { clipToPlotX, CurveType } from "../../core";
import { computeBaselineY } from "../../scales";
import { AreaSeriesPath } from "./AreaSeriesPath";

export interface AreaLayerProps {
  /** Скрывает весь слой без размонтирования. */
  visible?: boolean;
  /** Тип кривой. */
  curve?: CurveType;
  /** 0–1 */
  opacity?: number;
  /** Заливка градиентом (к прозрачному) вместо сплошного цвета. */
  gradient?: boolean;
  /** Значение Y, от которого закрывается область (по умолчанию — 0 в пределах домена). */
  baseline?: number;
  /** Красить заливку каждой серии по её тренду (рост/падение) вместо `series.color`. Цвет считается на UI-потоке — на live-графике не требует JS-рендера слоя. */
  colorByTrend?: boolean;
  /** С чем сравнивать при определении тренда: с первой точкой серии или с предыдущей. */
  trendCompare?: TrendCompareMode;
  /** Цвета трендов. */
  trendColors?: Partial<TrendColorMap>;
  /** Вести область через разрывы (`y: null`). По умолчанию `false`. */
  connectGaps?: boolean;
  /** Фильтр по id серии (undefined — все серии). */
  seriesId?: string;
}

/** Слой заливки (area) под линиями графика. */
export const AreaLayer: ChartLayerComponent<AreaLayerProps> = ({
  visible = true,
  curve = "linear",
  opacity = 0.25,
  gradient = true,
  baseline,
  colorByTrend = false,
  trendCompare = "previous",
  trendColors,
  connectGaps = false,
  seriesId,
}) => {
  const { series, seriesShared } = useChartSeries();
  const { yScale, plot } = useChartGeometry();
  const resolvedSeries = selectSeries(series, seriesId);
  const baselineY = useDerivedValue(
    () => computeBaselineY(yScale.value, baseline),
    [yScale, baseline],
  );

  const palette = useMemo<TrendColorMap>(
    () => ({
      up: DEFAULT_TREND_UP_COLOR,
      down: DEFAULT_TREND_DOWN_COLOR,
      flat: DEFAULT_TREND_NEUTRAL_COLOR,
      ...trendColors,
    }),
    [trendColors],
  );

  if (!visible) {
    return null;
  }

  return (
    <Group clip={clipToPlotX(plot)}>
      {resolvedSeries.map(item => (
        <AreaSeriesPath
          key={item.id}
          seriesId={item.id}
          seriesShared={seriesShared}
          curve={curve}
          connectGaps={connectGaps}
          baselineY={baselineY}
          color={item.color}
          colorByTrend={colorByTrend}
          trendCompare={trendCompare}
          palette={palette}
          opacity={opacity}
          gradient={gradient}
          gradientTop={plot.top}
          gradientBottom={plot.bottom}
        />
      ))}
    </Group>
  );
};
