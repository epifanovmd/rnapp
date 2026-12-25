import React, { FC, ReactElement, useCallback, useState } from "react";
import { LayoutChangeEvent, StyleSheet } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated";

import {
  ActivePoint,
  collectActivePoints,
  useChartGeometry,
  useChartGesture,
  useChartSeries,
  useIndicesEffect,
} from "../../core";
import { tooltipOrigin } from "./tooltip-position";
import type { TooltipPlacement, TooltipSide } from "./types";
import { useTooltipAnchor } from "./useTooltipAnchor";

export interface TooltipOverlayProps {
  /** Содержимое (компоненты React Native); `null` — тултипа нет. */
  render: (
    points: ActivePoint[],
    /** Точки второго касания (`Chart.twoFingerEnabled`). */
    secondary: ActivePoint[] | null,
  ) => ReactElement | null;
  /** По умолчанию `"above-left"`. */
  placement?: TooltipPlacement;
  /** Сторона от точки привязки (только `placement="follow"`). */
  side?: TooltipSide;
  /** px. По умолчанию 12. */
  offset?: number;
  /** К точке первой серии, а не к пальцу. */
  anchorToPoint?: boolean;
}

interface OverlayPoints {
  primary: ActivePoint[];
  secondary: ActivePoint[] | null;
}

/**
 * Тултип из обычных компонентов — для `Chart.overlay`. Содержимое
 * перерисовывается при смене точки, место следует за пальцем на UI-потоке.
 */
export const TooltipOverlay: FC<TooltipOverlayProps> = ({
  render,
  placement = "above-left",
  side = "top",
  offset = 12,
  anchorToPoint = false,
}) => {
  const { series } = useChartSeries();
  const { dimensions } = useChartGeometry();
  const { isActive } = useChartGesture();
  const { anchor, indices } = useTooltipAnchor({
    anchorToPoint,
    showSecondTouch: true,
  });
  const [points, setPoints] = useState<OverlayPoints | null>(null);
  const size = useSharedValue({ width: 0, height: 0 });

  const update = useCallback(
    ([first = -1, second = -1]: number[]) => {
      const primary = collectActivePoints(series, first);

      // Касание закончилось — содержимое остаётся до следующего, гаснет место.
      if (primary) {
        setPoints({ primary, secondary: collectActivePoints(series, second) });
      }
    },
    [series],
  );

  useIndicesEffect(indices, update);

  const handleLayout = useCallback(
    ({ nativeEvent: { layout } }: LayoutChangeEvent) => {
      size.value = { width: layout.width, height: layout.height };
    },
    [size],
  );

  const style = useAnimatedStyle(() => {
    const { x, y } = tooltipOrigin(anchor.value, size.value, dimensions, {
      placement,
      side,
      offset,
    });

    return {
      // До измерения место неизвестно.
      opacity:
        isActive.value && indices.value[0] >= 0 && size.value.width > 0 ? 1 : 0,
      transform: [{ translateX: x }, { translateY: y }],
    };
  }, [anchor, size, dimensions, placement, side, offset, isActive, indices]);

  const content = points ? render(points.primary, points.secondary) : null;

  return (
    <Animated.View
      style={[styles.box, style]}
      pointerEvents={"none"}
      onLayout={handleLayout}
    >
      {content}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  box: { position: "absolute", left: 0, top: 0 },
});
