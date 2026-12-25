import React, { FC, PropsWithChildren, useCallback, useState } from "react";
import {
  AccessibilityActionEvent,
  AccessibilityProps,
  StyleSheet,
  View,
} from "react-native";

import { collectActivePoints } from "../hooks/useActivePoints";
import type { ActivePoint, IChartSeries } from "../types";
import type { ChartViewport } from "../viewport/useChartViewport";
import { describePoint, describeSeries } from "./describe-points";
import { nextPointStop, resolvePointStops } from "./point-stops";

const ACTIONS: AccessibilityProps["accessibilityActions"] = [
  { name: "increment", label: "Следующая точка" },
  { name: "decrement", label: "Предыдущая точка" },
];

export interface ChartAccessibilityProps {
  series: IChartSeries[];
  viewport: ChartViewport;
  accessible: boolean;
  label: string;
  getValue?: (points: ActivePoint[] | null) => string;
}

/**
 * График для программ чтения с экрана — один регулируемый элемент: свайпы
 * вверх и вниз ведут по точкам видимого окна.
 */
export const ChartAccessibility: FC<
  PropsWithChildren<ChartAccessibilityProps>
> = ({ series, viewport, accessible, label, getValue, children }) => {
  const [index, setIndex] = useState<number | null>(null);

  const handleAction = useCallback(
    ({ nativeEvent }: AccessibilityActionEvent) => {
      const direction =
        nativeEvent.actionName === "increment" ? "forward" : "backward";
      const stops = resolvePointStops(
        series[0]?.data ?? [],
        viewport.start.value,
        viewport.end.value,
      );

      if (stops) {
        setIndex(previous => nextPointStop(stops, previous, direction));
      }
    },
    [series, viewport],
  );

  const describe = () => {
    const points = index === null ? null : collectActivePoints(series, index);

    if (getValue) return getValue(points);

    return index === null
      ? describeSeries(series)
      : describePoint(points, index, series[0]?.data.length ?? 0);
  };

  if (!accessible) {
    return (
      <View
        style={styles.fill}
        accessibilityElementsHidden
        importantForAccessibility={"no-hide-descendants"}
      >
        {children}
      </View>
    );
  }

  return (
    <View
      style={styles.fill}
      accessible
      accessibilityRole={"adjustable"}
      accessibilityLabel={label}
      accessibilityValue={{ text: describe() }}
      accessibilityActions={ACTIONS}
      onAccessibilityAction={handleAction}
    >
      {children}
    </View>
  );
};

const styles = StyleSheet.create({ fill: { flex: 1 } });
