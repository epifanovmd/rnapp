import { Circle, DashPathEffect, Line, vec } from "@shopify/react-native-skia";
import React from "react";
import { useDerivedValue } from "react-native-reanimated";

import { EMPTY_CHIP, scaleToRange } from "../../core";
import { CrosshairYLabel } from "./CrosshairYLabel";
import type { CrosshairSeriesIndicatorProps } from "./types";

/** За холстом: точки нет или она в разрыве. Одна ссылка — прокрутка окна не будит линии и подписи. */
const HIDDEN_POINT = { x: -1e4, y: -1e4 };

export const CrosshairSeriesIndicator = React.memo(
  ({
    seriesIndex,
    labels,
    seriesShared,
    activeIndices,
    xScale,
    yScale,
    color,
    radius,
    strokeWidth,
    dashIntervals,
    left,
    right,
    canvasWidth,
    canvasHeight,
    showMarker,
    showHorizontalLine,
    horizontalLineColor,
    labelSide,
    showLabel,
    labelPosition,
    font,
    fontSize,
    labelBackground,
    labelTextColor,
  }: CrosshairSeriesIndicatorProps) => {
    const point = useDerivedValue(() => {
      const index = activeIndices.value[seriesIndex] ?? -1;
      const columns = seriesShared.value[seriesIndex]?.levels[0];

      return columns && index >= 0 && !Number.isNaN(columns.ys[index] ?? NaN)
        ? {
            x: scaleToRange(xScale.value, columns.xs[index]),
            y: scaleToRange(yScale.value, columns.ys[index]),
          }
        : HIDDEN_POINT;
    }, [activeIndices, seriesShared, xScale, yScale, seriesIndex]);

    const horizontalP1 = useDerivedValue(
      () => vec(left, point.value.y),
      [point, left],
    );

    const horizontalP2 = useDerivedValue(
      () => vec(right, point.value.y),
      [point, right],
    );

    const label = useDerivedValue(
      () => labels.value.y[seriesIndex] ?? EMPTY_CHIP,
      [labels, seriesIndex],
    );

    const horizontalColor = horizontalLineColor ?? color;

    return (
      <>
        {showHorizontalLine && (
          <Line
            p1={horizontalP1}
            p2={horizontalP2}
            color={horizontalColor}
            strokeWidth={strokeWidth}
          >
            {dashIntervals && <DashPathEffect intervals={dashIntervals} />}
          </Line>
        )}
        {showMarker && <Circle c={point} r={radius} color={color} />}
        {showLabel && (
          <CrosshairYLabel
            anchorPoint={point}
            edgeX={labelPosition === "right" ? right : left}
            canvasWidth={canvasWidth}
            canvasHeight={canvasHeight}
            position={labelPosition}
            labelSide={labelSide}
            label={label}
            font={font}
            fontSize={fontSize}
            background={labelBackground}
            textColor={labelTextColor}
          />
        )}
      </>
    );
  },
);
