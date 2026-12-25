import { LinearGradient, Rect, vec } from "@shopify/react-native-skia";
import React, { memo } from "react";
import { useDerivedValue } from "react-native-reanimated";

import { useChartGeometry, useChartTheme } from "../../core";
import {
  bandLabelOrigin,
  PixelRect,
  referenceBandRect,
} from "./reference-geometry";
import { ReferenceLabel } from "./ReferenceLabel";
import type { ReferenceBandLayerProps } from "./types";

const HIDDEN_RECT: PixelRect = { x: 0, y: 0, width: 0, height: 0 };

/** Зона между двумя значениями X или Y: норма, опасный диапазон, выходные. */
export const ReferenceBandLayer = memo(
  ({
    visible = true,
    axis = "y",
    yAxis = "left",
    from,
    to,
    color: colorProp,
    opacity = 0.12,
    gradientColors,
    label,
    ...labelProps
  }: ReferenceBandLayerProps) => {
    const theme = useChartTheme();
    const color = colorProp ?? theme.upColor;
    const { xScale, yScales, plot } = useChartGeometry();
    const scale = axis === "x" ? xScale : yScales[yAxis];

    const rect = useDerivedValue(
      () => referenceBandRect(axis, scale.value, plot, from, to) ?? HIDDEN_RECT,
      [axis, scale, plot, from, to],
    );
    // Подпись — внутри зоны у её верхнего или левого края.
    const labelPixel = useDerivedValue(() => {
      if (rect.value.width === 0) return null;

      return axis === "x" ? rect.value.x : rect.value.y;
    }, [rect, axis]);
    const isReversed = useDerivedValue(
      () => scale.value.r1 < scale.value.r0,
      [scale],
    );
    const gradientEdges = useDerivedValue(() => {
      const { x, y, width, height } = rect.value;
      const near = vec(x, y);
      const far = axis === "x" ? vec(x + width, y) : vec(x, y + height);

      return isReversed.value
        ? { start: far, end: near }
        : { start: near, end: far };
    }, [rect, axis, isReversed]);
    const gradientStart = useDerivedValue(
      () => gradientEdges.value.start,
      [gradientEdges],
    );
    const gradientEnd = useDerivedValue(
      () => gradientEdges.value.end,
      [gradientEdges],
    );

    if (!visible) {
      return null;
    }

    return (
      <>
        <Rect rect={rect} color={color} opacity={opacity}>
          {gradientColors && (
            <LinearGradient
              start={gradientStart}
              end={gradientEnd}
              colors={gradientColors}
            />
          )}
        </Rect>
        {label && (
          <ReferenceLabel
            {...labelProps}
            label={label}
            axis={axis}
            pixel={labelPixel}
            resolveOrigin={bandLabelOrigin}
            color={color}
          />
        )}
      </>
    );
  },
);
