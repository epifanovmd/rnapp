import { Group } from "@shopify/react-native-skia";
import React, { memo, useMemo } from "react";

import {
  BandSizing,
  clipToPlotX,
  useChartGeometry,
  useChartSeries,
} from "../../core";
import { resolveBarGroups } from "./bar-groups";
import { BarSeries } from "./BarSeries";
import type { BarLayerProps, BarValuesOptions } from "./types";
import type { BarInputOptions } from "./useBarInput";

const DEFAULT_VALUES: BarValuesOptions = {};

/**
 * Столбцы: серии рядом, а с `series.stack` — стопкой. Нижняя граница домена —
 * не ноль, если не задать `Chart.beginAtZero`; крайние столбцы целиком — с
 * `Chart.xBandInset`.
 */
export const BarLayer = memo(
  ({
    visible = true,
    seriesIds,
    barWidth,
    minBarWidth = 3,
    maxBarWidth = 48,
    gap = 0.3,
    groupGap = 2,
    radius = 3,
    baseline,
    opacity = 1,
    gradientTo,
    negativeColor,
    getColor,
    inactiveOpacity = 0.4,
    aggregate = "max",
    showValues = false,
    onBarPress,
  }: BarLayerProps) => {
    const { series } = useChartSeries();
    const { plot } = useChartGeometry();
    const { slots, groupCount } = useMemo(
      () =>
        resolveBarGroups(
          seriesIds
            ? series.filter(item => seriesIds.includes(item.id))
            : series,
        ),
      [series, seriesIds],
    );
    const sizing = useMemo<BandSizing>(
      () => ({
        fixedWidth: barWidth,
        minWidth: minBarWidth,
        maxWidth: maxBarWidth,
        gap,
        groupGap,
      }),
      [barWidth, minBarWidth, maxBarWidth, gap, groupGap],
    );
    const options = useMemo<BarInputOptions>(
      () => ({ groupCount, sizing, aggregate, baseline, radius }),
      [groupCount, sizing, aggregate, baseline, radius],
    );
    const values =
      showValues === true ? DEFAULT_VALUES : showValues || undefined;

    if (!visible) {
      return null;
    }

    return (
      <Group clip={clipToPlotX(plot)}>
        {slots.map(slot => (
          <BarSeries
            key={slot.series.id}
            slot={slot}
            options={options}
            opacity={opacity}
            inactiveOpacity={inactiveOpacity}
            gradientTo={gradientTo}
            negativeColor={negativeColor}
            getColor={getColor}
            values={values}
            onPress={onBarPress}
          />
        ))}
      </Group>
    );
  },
);
