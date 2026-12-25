import { Group } from "@shopify/react-native-skia";
import React, { FC, useCallback, useMemo } from "react";
import { useDerivedValue } from "react-native-reanimated";

import {
  hasValue,
  useChartGesture,
  useChartSeries,
  useChartTapEffect,
  useSeriesOpacity,
} from "../../core";
import { BarColorResolver, resolveBarPalette } from "./bar-colors";
import type { BarSlot } from "./bar-groups";
import { BarActivePath } from "./BarActivePath";
import { BarColorPath } from "./BarColorPath";
import { BarValueLabels } from "./BarValueLabels";
import { findBarAt } from "./find-bar-at";
import type { BarPressEvent, BarValuesOptions } from "./types";
import { BarInputOptions, useBarInput } from "./useBarInput";

interface BarSeriesProps {
  slot: BarSlot;
  options: BarInputOptions;
  opacity: number;
  inactiveOpacity: number;
  gradientTo?: number;
  negativeColor?: string;
  getColor?: BarColorResolver;
  values?: BarValuesOptions;
  onPress?: (event: BarPressEvent) => void;
}

/** Столбцы одной серии: по пути на цвет, активный столбец и подписи. */
export const BarSeries: FC<BarSeriesProps> = ({
  slot,
  options,
  opacity: opacityProp,
  inactiveOpacity,
  gradientTo,
  negativeColor,
  getColor,
  values,
  onPress,
}) => {
  const { series } = slot;
  const opacity = opacityProp * useSeriesOpacity(series.id);
  const { series: allSeries } = useChartSeries();
  const { isActive } = useChartGesture();
  const palette = useMemo(
    () => resolveBarPalette(series, getColor, negativeColor),
    [series, getColor, negativeColor],
  );
  const input = useBarInput(slot, palette, options);
  const hitTest = useCallback(
    (x: number, y: number) => {
      "worklet";

      return input.value ? findBarAt(input.value, x, y) : -1;
    },
    [input],
  );
  const handlePress = useCallback(
    (pointIndex: number) => {
      const size = Math.pow(2, input.value?.frame.level ?? 0);
      const points = series.data
        .slice(pointIndex, pointIndex + size)
        .filter(hasValue);

      if (points.length > 0) onPress?.({ series, points });
    },
    [input, series, onPress],
  );

  useChartTapEffect(hitTest, handlePress, !!onPress);

  const highlights = inactiveOpacity < 1;

  const barsOpacity = useDerivedValue(
    () => (highlights && isActive.value ? opacity * inactiveOpacity : opacity),
    [highlights, isActive, opacity, inactiveOpacity],
  );

  return (
    <>
      <Group opacity={barsOpacity}>
        {palette.colors.map((color, index) => (
          <BarColorPath
            key={color}
            input={input}
            colorIndex={index}
            color={color}
            gradientTo={gradientTo}
          />
        ))}
      </Group>
      {highlights && (
        <BarActivePath
          input={input}
          seriesIndex={allSeries.indexOf(series)}
          colors={palette.colors}
        />
      )}
      {values && <BarValueLabels series={series} input={input} {...values} />}
    </>
  );
};
