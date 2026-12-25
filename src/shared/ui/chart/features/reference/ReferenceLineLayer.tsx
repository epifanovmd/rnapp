import { DashPathEffect, Group, Line, vec } from "@shopify/react-native-skia";
import React, { memo } from "react";
import { useDerivedValue } from "react-native-reanimated";

import { DASH_PRESETS, useChartGeometry, useChartTheme } from "../../core";
import { referenceLabelOrigin, referencePixel } from "./reference-geometry";
import { ReferenceLabel } from "./ReferenceLabel";
import type { ReferenceLineLayerProps } from "./types";

/** Пороговая линия на значении X или Y: норма, лимит, событие. */
export const ReferenceLineLayer = memo(
  ({
    visible = true,
    axis = "y",
    yAxis = "left",
    value,
    color: colorProp,
    strokeWidth = 1,
    lineType = "dashed",
    dashArray,
    label,
    ...labelProps
  }: ReferenceLineLayerProps) => {
    const theme = useChartTheme();
    const color = colorProp ?? theme.downColor;
    const { xScale, yScales, plot } = useChartGeometry();
    const scale = axis === "x" ? xScale : yScales[yAxis];
    const intervals = dashArray ?? DASH_PRESETS[lineType];

    const pixel = useDerivedValue(
      () => referencePixel(scale.value, value),
      [scale, value],
    );
    const transform = useDerivedValue(() => {
      const shift = pixel.value ?? 0;

      return axis === "x" ? [{ translateX: shift }] : [{ translateY: shift }];
    }, [pixel, axis]);
    const opacity = useDerivedValue(
      () => (pixel.value === null ? 0 : 1),
      [pixel],
    );

    if (!visible) {
      return null;
    }

    return (
      <>
        <Group transform={transform} opacity={opacity}>
          <Line
            p1={axis === "x" ? vec(0, plot.top) : vec(plot.left, 0)}
            p2={axis === "x" ? vec(0, plot.bottom) : vec(plot.right, 0)}
            color={color}
            strokeWidth={strokeWidth}
          >
            {intervals && <DashPathEffect intervals={intervals} />}
          </Line>
        </Group>
        {label && (
          <ReferenceLabel
            {...labelProps}
            label={label}
            axis={axis}
            pixel={pixel}
            resolveOrigin={referenceLabelOrigin}
            color={color}
          />
        )}
      </>
    );
  },
);
