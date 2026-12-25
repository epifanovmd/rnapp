import { Group } from "@shopify/react-native-skia";
import React, { useMemo } from "react";

import { useChartGeometry, useChartSeries } from "../../core/context";
import {
  DEFAULT_TREND_DOWN_COLOR,
  DEFAULT_TREND_NEUTRAL_COLOR,
  DEFAULT_TREND_UP_COLOR,
  TrendColorMap,
  TrendCompareMode,
} from "../../core/hooks/useTrendColor";
import { CurveType } from "../../core/path/trace-curve";
import type { ChartLayerComponent } from "../../core/types";
import { clipToPlotX } from "../../core/utils/clip-to-plot";
import { DASH_PRESETS, LineDashType } from "../../core/utils/dash-pattern";
import { selectSeries } from "../../core/utils/select-series";
import { LineEndDot } from "./LineEndDot";
import { LineSeriesPath } from "./LineSeriesPath";
import type { LineGapStyle } from "./types";

export interface LineLayerProps {
  /** Скрывает весь слой без размонтирования. */
  visible?: boolean;
  /** Тип кривой. */
  curve?: CurveType;
  /** px. */
  strokeWidth?: number;
  /** Форма концов. */
  strokeCap?: "butt" | "round" | "square";
  /** Форма соединений. */
  strokeJoin?: "miter" | "round" | "bevel";
  /** Сплошная/пунктирная/точечная. */
  lineType?: LineDashType;
  /** Свой паттерн штрихов (px); учитывается только если `lineType` не `"solid"`. */
  dashArray?: number[];
  /** Рисовать точку в последней точке данных каждой серии (на конце линии). */
  showEndDot?: boolean;
  /** px. */
  endDotRadius?: number;
  /** Цвет заливки точки на конце линии (по умолчанию — цвет самой линии этой серии). */
  endDotColor?: string;
  /** Цвет обводки точки на конце линии (без него обводка не рисуется). */
  endDotStrokeColor?: string;
  /** px. */
  endDotStrokeWidth?: number;
  /** Красить каждую линию по её тренду (рост/падение) вместо `series.color`. Цвет считается на UI-потоке (см. `useTrendColor`) — на live-графике не требует JS-рендера слоя. */
  colorByTrend?: boolean;
  /** С чем сравнивать при определении тренда: с первой точкой серии или с предыдущей. */
  trendCompare?: TrendCompareMode;
  /** Цвета трендов. */
  trendColors?: Partial<TrendColorMap>;
  /** Вести линию через разрывы (`y: null`), как будто их нет. По умолчанию `false`. */
  connectGaps?: boolean;
  /** Рисовать через разрывы прямые отрезки другого вида; без него — пусто. */
  gapStyle?: LineGapStyle;
  /** Рисовать и нижнюю границу — у диапазона (`low`) и стопки. По умолчанию `false`. */
  showLow?: boolean;
  /** Фильтр по id серии (undefined — все серии). */
  seriesId?: string;
}

/** Слой линий для серий графика. */
export const LineLayer: ChartLayerComponent<LineLayerProps> = ({
  visible = true,
  curve = "linear",
  strokeWidth = 2,
  strokeCap = "round",
  strokeJoin = "round",
  lineType = "solid",
  dashArray,
  showEndDot = false,
  endDotRadius = 4,
  endDotColor,
  endDotStrokeColor,
  endDotStrokeWidth = 2,
  colorByTrend = false,
  trendCompare = "previous",
  trendColors,
  connectGaps = false,
  gapStyle,
  showLow = false,
  seriesId,
}) => {
  const { series, seriesShared } = useChartSeries();
  const { xScale, plot } = useChartGeometry();
  const resolvedSeries = selectSeries(series, seriesId);
  const intervals = dashArray ?? DASH_PRESETS[lineType];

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
    <>
      <Group clip={clipToPlotX(plot)}>
        {resolvedSeries.map(item => (
          <LineSeriesPath
            key={item.id}
            seriesId={item.id}
            seriesShared={seriesShared}
            curve={curve}
            connectGaps={connectGaps}
            gapStyle={gapStyle}
            showLow={showLow}
            color={item.color}
            colorByTrend={colorByTrend}
            trendCompare={trendCompare}
            palette={palette}
            strokeWidth={strokeWidth}
            strokeCap={strokeCap}
            strokeJoin={strokeJoin}
            dashIntervals={intervals}
          />
        ))}
      </Group>
      {showEndDot &&
        resolvedSeries.map(
          item =>
            item.data.length > 0 && (
              <LineEndDot
                key={item.id}
                seriesId={item.id}
                seriesShared={seriesShared}
                xScale={xScale}
                color={item.color}
                colorByTrend={colorByTrend}
                trendCompare={trendCompare}
                palette={palette}
                radius={endDotRadius}
                fillColor={endDotColor}
                strokeColor={endDotStrokeColor}
                strokeWidth={endDotStrokeWidth}
              />
            ),
        )}
    </>
  );
};
