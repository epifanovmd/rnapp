import { DashPathEffect, Group, Line, vec } from "@shopify/react-native-skia";
import React, { useCallback } from "react";
import { useDerivedValue, useSharedValue } from "react-native-reanimated";

import { resolveYAxis, scaleToRange, useIndicesEffect } from "../../core";
import {
  buildCrosshairLabels,
  CrosshairLabels,
  EMPTY_CROSSHAIR_LABELS,
} from "./crosshair-labels";
import { CrosshairSeriesIndicator } from "./CrosshairSeriesIndicator";
import { CrosshairXLabel } from "./CrosshairXLabel";
import type { CrosshairLineProps } from "./types";

export const CrosshairLine = React.memo(
  ({
    series,
    seriesShared,
    dimensions,
    xScale,
    yScales,
    touchX,
    active,
    activeIndices,
    color,
    strokeWidth,
    markerRadius,
    showVerticalLine,
    showMarkers,
    showHorizontalLines,
    horizontalLineColor,
    labelSideX,
    labelSideY,
    dashIntervals,
    showXLabel,
    xLabelPosition,
    xLabelFormatter,
    showYLabels,
    yLabelPosition,
    yLabelFormatter,
    font,
    fontSize,
    labelBackground,
    labelTextColor,
  }: CrosshairLineProps) => {
    const labels = useSharedValue<CrosshairLabels>(EMPTY_CROSSHAIR_LABELS);

    const updateLabels = useCallback(
      (indices: number[]) => {
        labels.value = buildCrosshairLabels(series, indices, {
          font,
          formatX: showXLabel ? xLabelFormatter : undefined,
          formatY: showYLabels ? yLabelFormatter : undefined,
        });
      },
      [
        labels,
        series,
        font,
        showXLabel,
        xLabelFormatter,
        showYLabels,
        yLabelFormatter,
      ],
    );

    useIndicesEffect(activeIndices, updateLabels, showXLabel || showYLabels);

    const xLabel = useDerivedValue(() => labels.value.x, [labels]);

    const snappedX = useDerivedValue(() => {
      const index = activeIndices.value[0] ?? -1;
      const target =
        index >= 0 ? seriesShared.value[0]?.levels[0].xs[index] : undefined;

      return target === undefined
        ? touchX.value
        : scaleToRange(xScale.value, target);
    }, [activeIndices, seriesShared, xScale, touchX]);

    const verticalP1 = useDerivedValue(
      () => vec(snappedX.value, dimensions.padding.top),
      [snappedX, dimensions],
    );

    const verticalP2 = useDerivedValue(
      () => vec(snappedX.value, dimensions.height - dimensions.padding.bottom),
      [snappedX, dimensions],
    );

    const opacity = useDerivedValue(() => (active.value ? 1 : 0), [active]);

    const left = dimensions.padding.left;
    const right = dimensions.width - dimensions.padding.right;

    return (
      <Group opacity={opacity}>
        {showVerticalLine && (
          <Line
            p1={verticalP1}
            p2={verticalP2}
            color={color}
            strokeWidth={strokeWidth}
          >
            {dashIntervals && <DashPathEffect intervals={dashIntervals} />}
          </Line>
        )}
        {series.map((item, index) => (
          <CrosshairSeriesIndicator
            key={item.id}
            seriesIndex={index}
            labels={labels}
            seriesShared={seriesShared}
            activeIndices={activeIndices}
            xScale={xScale}
            yScale={yScales[resolveYAxis(item)]}
            color={item.color}
            radius={markerRadius}
            strokeWidth={strokeWidth}
            dashIntervals={dashIntervals}
            left={left}
            right={right}
            canvasWidth={dimensions.width}
            canvasHeight={dimensions.height}
            showMarker={showMarkers}
            showHorizontalLine={showHorizontalLines}
            horizontalLineColor={horizontalLineColor}
            labelSide={labelSideY}
            showLabel={showYLabels}
            labelPosition={yLabelPosition ?? resolveYAxis(item)}
            font={font}
            fontSize={fontSize}
            labelBackground={labelBackground}
            labelTextColor={labelTextColor}
          />
        ))}
        {showXLabel && (
          <CrosshairXLabel
            anchorX={snappedX}
            edgeY={
              xLabelPosition === "top"
                ? dimensions.padding.top
                : dimensions.height - dimensions.padding.bottom
            }
            position={xLabelPosition}
            labelSide={labelSideX}
            canvasWidth={dimensions.width}
            canvasHeight={dimensions.height}
            label={xLabel}
            font={font}
            fontSize={fontSize}
            background={labelBackground}
            textColor={labelTextColor}
          />
        )}
      </Group>
    );
  },
);
