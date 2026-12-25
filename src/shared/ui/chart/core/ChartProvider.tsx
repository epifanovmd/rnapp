import React, { FC, PropsWithChildren, useEffect, useMemo } from "react";
import {
  useAnimatedReaction,
  useDerivedValue,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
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
import { packSeries } from "./data/series-columns";
import {
  useActivePoints,
  useDomain,
  useSyncedSharedValue,
  useVisibleSlices,
} from "./hooks";
import { useActiveIndices } from "./interaction";
import { createLinearScale } from "./scale/linear-scale";
import { resolveAutoYDomain } from "./scale/y-domain";
import type { ChartProviderProps } from "./types";
import { resolvePlotRect } from "./utils/plot-rect";
import {
  autoMinSpan,
  isRangeValid,
  lastRange,
  ViewRange,
} from "./viewport/viewport-math";

/** Длительность анимации домена Y, мс. */
const Y_DOMAIN_DURATION = 200;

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
  yDomain,
  beginAtZero = false,
  xPaddingRatio,
  yPaddingRatio = 0,
  yNice = 5,
  animateYDomain = true,
  xReverse = false,
  yReverse = false,
  onChange,
  children,
}) => {
  const packed = useMemo(() => packSeries(series), [series]);
  const bounds = useDomain(
    packed.extent.xMin,
    packed.extent.xMax,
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

  const fixedY = Array.isArray(yDomain) ? yDomain : undefined;
  const fixedYMin = fixedY?.[0];
  const fixedYMax = fixedY?.[1];
  const resolveY = typeof yDomain === "function" ? yDomain : undefined;
  const niceTickCount = yNice === false ? 0 : yNice;

  const yDomainTarget = useDerivedValue<[number, number] | null>(() => {
    if (fixedYMin !== undefined && fixedYMax !== undefined) {
      return [fixedYMin, fixedYMax];
    }

    const extent = slices.value.extent;

    if (!extent) {
      return null;
    }

    return resolveY
      ? resolveY(extent)
      : resolveAutoYDomain(extent, {
          beginAtZero,
          paddingRatio: yPaddingRatio,
          niceTickCount,
        });
  }, [
    fixedYMin,
    fixedYMax,
    slices,
    resolveY,
    beginAtZero,
    yPaddingRatio,
    niceTickCount,
  ]);

  const yMin = useSharedValue(NaN);
  const yMax = useSharedValue(NaN);

  useAnimatedReaction(
    () => yDomainTarget.value,
    (next, previous) => {
      if (!next) {
        return;
      }

      if (!animateYDomain || !previous || !Number.isFinite(yMin.value)) {
        yMin.value = next[0];
        yMax.value = next[1];

        return;
      }

      if (next[0] !== previous[0]) {
        yMin.value = withTiming(next[0], { duration: Y_DOMAIN_DURATION });
      }
      if (next[1] !== previous[1]) {
        yMax.value = withTiming(next[1], { duration: Y_DOMAIN_DURATION });
      }
    },
    [yDomainTarget, animateYDomain],
  );

  const yFrom = yReverse ? plot.top : plot.bottom;
  const yTo = yReverse ? plot.bottom : plot.top;

  const yScale = useDerivedValue(() => {
    const target = yDomainTarget.value;
    const low = Number.isFinite(yMin.value) ? yMin.value : (target?.[0] ?? 0);
    const high = Number.isFinite(yMax.value) ? yMax.value : (target?.[1] ?? 1);

    return createLinearScale([low, high], [yFrom, yTo]);
  }, [yDomainTarget, yMin, yMax, yFrom, yTo]);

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
    () => ({ dimensions, plot, xScale, yScale, yDomainTarget, viewport }),
    [dimensions, plot, xScale, yScale, yDomainTarget, viewport],
  );

  const seriesValue = useMemo<ChartSeriesContextValue>(
    () => ({ series, seriesShared, slices }),
    [series, seriesShared, slices],
  );

  const gestureValue = useMemo<ChartGestureContextValue>(
    () => ({
      touchX: interaction.touchX,
      touchY: interaction.touchY,
      isActive: interaction.isActive,
      touchX2: interaction.touchX2,
      touchY2: interaction.touchY2,
      isSecondActive: interaction.isSecondActive,
    }),
    [
      interaction.touchX,
      interaction.touchY,
      interaction.isActive,
      interaction.touchX2,
      interaction.touchY2,
      interaction.isSecondActive,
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
