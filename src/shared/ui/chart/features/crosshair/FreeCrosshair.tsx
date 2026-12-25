import { DashPathEffect, Group, Line, vec } from "@shopify/react-native-skia";
import React, { FC, useCallback } from "react";
import {
  useAnimatedReaction,
  useDerivedValue,
  useSharedValue,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import {
  ChipLabel,
  EMPTY_CHIP,
  measureChip,
  scaleToDomain,
  SkFont,
  useChartGeometry,
  useChartGesture,
  useChartSeries,
  useSeriesYScale,
} from "../../core";
import { CrosshairXLabel } from "./CrosshairXLabel";
import { CrosshairYLabel } from "./CrosshairYLabel";
import type { CrosshairLayerProps } from "./types";

type TFreeLabelProps = Required<
  Pick<
    CrosshairLayerProps,
    | "showVerticalLine"
    | "showHorizontalLines"
    | "showXLabel"
    | "showYLabels"
    | "xLabelPosition"
    | "xLabelFormatter"
    | "yLabelFormatter"
    | "strokeWidth"
    | "color"
    | "labelBackground"
    | "labelTextColor"
  >
>;

interface FreeCrosshairProps
  extends
    TFreeLabelProps,
    Pick<
      CrosshairLayerProps,
      "yLabelPosition" | "labelSideX" | "labelSideY" | "horizontalLineColor"
    > {
  font: SkFont;
  fontSize: number;
  dashIntervals?: number[];
}

/** Перекрестие ровно под пальцем: значения — по шкалам, а не по точке данных. */
export const FreeCrosshair: FC<FreeCrosshairProps> = ({
  showVerticalLine,
  showHorizontalLines,
  showXLabel,
  showYLabels,
  xLabelPosition,
  yLabelPosition = "left",
  xLabelFormatter,
  yLabelFormatter,
  labelSideX,
  labelSideY,
  strokeWidth,
  color,
  horizontalLineColor = color,
  labelBackground,
  labelTextColor,
  font,
  fontSize,
  dashIntervals,
}) => {
  const { series } = useChartSeries();
  const { xScale, plot, dimensions } = useChartGeometry();
  const yScale = useSeriesYScale();
  const { touchX, touchY, isActive } = useChartGesture();

  const xLabel = useSharedValue<ChipLabel>(EMPTY_CHIP);
  const yLabel = useSharedValue<ChipLabel>(EMPTY_CHIP);

  const updateLabels = useCallback(
    (x: number, y: number) => {
      if (showXLabel) xLabel.value = measureChip(font, xLabelFormatter(x));
      if (showYLabels && series[0]) {
        yLabel.value = measureChip(font, yLabelFormatter(y, series[0]));
      }
    },
    [
      showXLabel,
      showYLabels,
      xLabel,
      yLabel,
      font,
      xLabelFormatter,
      yLabelFormatter,
      series,
    ],
  );

  useAnimatedReaction(
    () =>
      isActive.value
        ? {
            x: scaleToDomain(xScale.value, touchX.value),
            y: scaleToDomain(yScale.value, touchY.value),
          }
        : null,
    (next, previous) => {
      if (next && (next.x !== previous?.x || next.y !== previous.y)) {
        scheduleOnRN(updateLabels, next.x, next.y);
      }
    },
    [isActive, xScale, yScale, touchX, touchY, updateLabels],
  );

  const point = useDerivedValue(
    () => ({ x: touchX.value, y: touchY.value }),
    [touchX, touchY],
  );
  const vertical = useDerivedValue(
    () => [{ translateX: touchX.value }],
    [touchX],
  );
  const horizontal = useDerivedValue(
    () => [{ translateY: touchY.value }],
    [touchY],
  );
  const opacity = useDerivedValue(() => (isActive.value ? 1 : 0), [isActive]);

  const chipProps = {
    canvasWidth: dimensions.width,
    canvasHeight: dimensions.height,
    font,
    fontSize,
    background: labelBackground,
    textColor: labelTextColor,
  };

  return (
    <Group opacity={opacity}>
      {showVerticalLine && (
        <Group transform={vertical}>
          <Line
            p1={vec(0, plot.top)}
            p2={vec(0, plot.bottom)}
            color={color}
            strokeWidth={strokeWidth}
          >
            {dashIntervals && <DashPathEffect intervals={dashIntervals} />}
          </Line>
        </Group>
      )}
      {showHorizontalLines && (
        <Group transform={horizontal}>
          <Line
            p1={vec(plot.left, 0)}
            p2={vec(plot.right, 0)}
            color={horizontalLineColor}
            strokeWidth={strokeWidth}
          >
            {dashIntervals && <DashPathEffect intervals={dashIntervals} />}
          </Line>
        </Group>
      )}
      {showXLabel && (
        <CrosshairXLabel
          {...chipProps}
          anchorX={touchX}
          edgeY={xLabelPosition === "top" ? plot.top : plot.bottom}
          position={xLabelPosition}
          labelSide={labelSideX}
          label={xLabel}
        />
      )}
      {showYLabels && (
        <CrosshairYLabel
          {...chipProps}
          anchorPoint={point}
          edgeX={yLabelPosition === "right" ? plot.right : plot.left}
          position={yLabelPosition}
          labelSide={labelSideY}
          label={yLabel}
        />
      )}
    </Group>
  );
};
