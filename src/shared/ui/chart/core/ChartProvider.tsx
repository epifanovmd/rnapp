import React, { FC, PropsWithChildren, useEffect, useMemo } from "react";
import { useDerivedValue } from "react-native-reanimated";
import { scheduleOnUI } from "react-native-worklets";

import {
  ChartActiveIndicesContext,
  ChartActiveIndicesState,
  ChartGeometryContext,
  ChartGeometryContextValue,
  ChartGestureContext,
  ChartGestureContextValue,
  ChartSeriesContext,
  ChartSeriesContextValue,
} from "./context";
import { packSeries, resolveYAxis } from "./data/series-columns";
import {
  useActivePoints,
  useDomain,
  useSyncedSharedValue,
  useVisibleSlices,
  useYAxisScale,
} from "./hooks";
import { useActiveIndices } from "./interaction";
import { createLinearScale } from "./scale/linear-scale";
import type { ChartProviderProps } from "./types";
import { resolvePlotRect } from "./utils/plot-rect";
import {
  autoMinSpan,
  averageInterval,
  isRangeValid,
  lastRange,
  ViewRange,
} from "./viewport/viewport-math";

/**
 * Контекст-провайдер графика: окно по X, домен Y по видимым точкам, шкалы,
 * срезы с уровнем детализации и пиксельная геометрия — всё на UI-потоке, жест
 * и смена окна не вызывают React-рендер.
 */
export const ChartProvider: FC<PropsWithChildren<ChartProviderProps>> = ({
  series,
  dimensions,
  interaction,
  viewport,
  xDomain,
  yAxes,
  activeSeriesId,
  dimmedOpacity = 0.2,
  stackMode = "normal",
  xBandInset = false,
  xPaddingRatio,
  xReverse = false,
  onChange,
  children,
}) => {
  const packed = useMemo(
    () => packSeries(series, stackMode),
    [series, stackMode],
  );
  const interval = useMemo(() => averageInterval(series), [series]);
  const inset = xBandInset ? interval / 2 : 0;
  const bounds = useDomain(
    packed.extent.xMin - inset,
    packed.extent.xMax + inset,
    { paddingRatio: xPaddingRatio },
    xDomain,
  );
  const minSpan = useMemo(() => autoMinSpan(series), [series]);
  const { applyBounds } = viewport.worklets;

  useEffect(() => {
    scheduleOnUI(applyBounds, bounds[0], bounds[1], minSpan);
  }, [applyBounds, bounds, minSpan]);

  const plot = useMemo(() => resolvePlotRect(dimensions), [dimensions]);

  const seriesShared = useSyncedSharedValue(packed.columns);

  const { start: viewStart, end: viewEnd, initialSpan } = viewport;
  const boundsMin = bounds[0];
  const boundsMax = bounds[1];

  // До первого applyBounds окно ещё NaN — берётся окно по initialSpan от данных.
  const view = useDerivedValue<ViewRange>(() => {
    const current = { start: viewStart.value, end: viewEnd.value };

    return isRangeValid(current)
      ? current
      : lastRange(initialSpan, { min: boundsMin, max: boundsMax, minSpan: 0 });
  }, [viewStart, viewEnd, initialSpan, boundsMin, boundsMax]);

  const xFrom = xReverse ? plot.right : plot.left;
  const xTo = xReverse ? plot.left : plot.right;

  const xScale = useDerivedValue(
    () => createLinearScale([view.value.start, view.value.end], [xFrom, xTo]),
    [view, xFrom, xTo],
  );

  const slices = useVisibleSlices(seriesShared, view, Math.max(plot.width, 16));

  const left = useYAxisScale("left", slices, plot, yAxes.left);
  // Общие интервалы — только когда у правой оси есть серии: иначе левая
  // делится, как обычно.
  const aligned =
    yAxes.right.alignTicks !== false &&
    series.some(item => resolveYAxis(item) === "right");
  const right = useYAxisScale(
    "right",
    slices,
    plot,
    yAxes.right,
    aligned ? left.divisionCount : undefined,
  );

  const active1 = useActiveIndices(
    seriesShared,
    series.length,
    xScale,
    interaction.touchX,
    interaction.isActive,
  );
  const active2 = useActiveIndices(
    seriesShared,
    series.length,
    xScale,
    interaction.touchX2,
    interaction.isSecondActive,
  );

  useActivePoints(series, active1.indices, active2.indices, onChange);

  const geometryValue = useMemo<ChartGeometryContextValue>(
    () => ({
      dimensions,
      plot,
      xScale,
      yScale: left.scale,
      yScales: { left: left.scale, right: right.scale },
      yDivisions: aligned
        ? { left: left.divisions, right: right.divisions }
        : undefined,
      yDomainTarget: left.domainTarget,
      viewport,
    }),
    [
      dimensions,
      plot,
      xScale,
      left.scale,
      left.domainTarget,
      left.divisions,
      right.scale,
      right.divisions,
      aligned,
      viewport,
    ],
  );

  const seriesValue = useMemo<ChartSeriesContextValue>(
    () => ({
      series,
      columns: packed.columns,
      interval,
      seriesShared,
      slices,
      activeSeriesId,
      dimmedOpacity,
    }),
    [
      series,
      packed.columns,
      interval,
      seriesShared,
      slices,
      activeSeriesId,
      dimmedOpacity,
    ],
  );

  const gestureValue = useMemo<ChartGestureContextValue>(
    () => ({
      touchX: interaction.touchX,
      touchY: interaction.touchY,
      isActive: interaction.isActive,
      touchX2: interaction.touchX2,
      touchY2: interaction.touchY2,
      isSecondActive: interaction.isSecondActive,
      tap: interaction.tap,
    }),
    [
      interaction.touchX,
      interaction.touchY,
      interaction.isActive,
      interaction.touchX2,
      interaction.touchY2,
      interaction.isSecondActive,
      interaction.tap,
    ],
  );

  const activeIndicesValue = useMemo<ChartActiveIndicesState>(
    () => ({
      activeIndices: active1.indices,
      activeIndices2: active2.indices,
    }),
    [active1.indices, active2.indices],
  );

  return (
    <ChartGeometryContext.Provider value={geometryValue}>
      <ChartSeriesContext.Provider value={seriesValue}>
        <ChartGestureContext.Provider value={gestureValue}>
          <ChartActiveIndicesContext.Provider value={activeIndicesValue}>
            {children}
          </ChartActiveIndicesContext.Provider>
        </ChartGestureContext.Provider>
      </ChartSeriesContext.Provider>
    </ChartGeometryContext.Provider>
  );
};
