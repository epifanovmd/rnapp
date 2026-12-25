import { Group, Line, Path, Rect, Skia, vec } from "@shopify/react-native-skia";
import React, { useCallback, useMemo } from "react";
import { useDerivedValue } from "react-native-reanimated";

import {
  ChartYAxisId,
  defaultLabelFormatter,
  formatTimeTick,
  isInScaleRange,
  matchChartFont,
  scaleToRange,
  useChartGeometry,
  useChartTheme,
  useYAxisTicks,
} from "../../core";
import { AxisLabelsNode } from "./AxisLabelsNode";
import type { AxisLayerBaseProps } from "./types";
import { AxisLabelFormatter, useAxisLabels } from "./useAxisLabels";

export interface AxisLayerYProps extends AxisLayerBaseProps {
  /** Какую шкалу показывать. По умолчанию `"left"`. */
  yAxis?: ChartYAxisId;
  /** С какой стороны рисовать. По умолчанию — сторона `yAxis`. */
  position?: "left" | "right";
}

/** Зазор подписи внутри графика от линии деления, px. */
const IN_LABEL_GAP = 3;

/** Доля высоты домена, на которую деления строятся за каждым краем. */
const LABEL_EXTEND = 0.5;

/** Ось Y: деления следуют за доменом (в т.ч. его анимацией) на UI-потоке. */
export const AxisLayerY = React.memo(
  ({
    visible = true,
    yAxis = "left",
    position = yAxis,
    labelSide = "out",
    tickCount = 5,
    ticks: mode = "nice",
    formatLabel,
    color: colorProp,
    showAxisLine = true,
    lineWidth = 1,
    labelColor: labelColorProp,
    fontSize: fontSizeProp,
    fontFamily: fontFamilyProp,
    fontWeight,
    hideOverlapping = true,
    showTicks = true,
    tickLength = 4,
    labelBackground,
    background,
  }: AxisLayerYProps) => {
    const theme = useChartTheme();
    const color = colorProp ?? theme.axisColor;
    const labelColor = labelColorProp ?? theme.labelColor;
    const fontSize = fontSizeProp ?? theme.fontSize;
    const fontFamily = fontFamilyProp ?? theme.fontFamily;
    const { yScales, plot } = useChartGeometry();
    const yScale = yScales[yAxis];
    const font = useMemo(
      () => matchChartFont(fontFamily, fontSize, fontWeight),
      [fontFamily, fontSize, fontWeight],
    );
    const format = useMemo<AxisLabelFormatter>(
      () =>
        formatLabel ??
        (mode === "time"
          ? (value, tick) => formatTimeTick(value, tick.unit ?? undefined)
          : defaultLabelFormatter),
      [formatLabel, mode],
    );

    const ticks = useYAxisTicks(yAxis, mode, tickCount, LABEL_EXTEND);
    const labels = useAxisLabels(ticks, format, font);

    const isRight = position === "right";
    const isOut = labelSide === "out";
    const axisX = isRight ? plot.right : plot.left;

    const tickEndX = isRight
      ? isOut
        ? axisX + tickLength
        : axisX - tickLength
      : isOut
        ? axisX - tickLength
        : axisX + tickLength;

    // Снаружи — по центру деления; внутри — над линией сетки (у верхнего края
    // — под ней), не отнимая ширину у графика.
    const plotTop = plot.top;
    const place = useCallback(
      (pixel: number, width: number) => {
        "worklet";

        if (isOut) {
          return {
            x: isRight ? axisX + 8 : axisX - width - 8,
            y: pixel + fontSize * 0.3,
          };
        }

        const above = pixel - IN_LABEL_GAP;
        const y =
          above - fontSize < plotTop - 1
            ? pixel + fontSize + IN_LABEL_GAP
            : above;

        return { x: isRight ? axisX - width - 4 : axisX + 4, y };
      },
      [isRight, isOut, axisX, fontSize, plotTop],
    );

    const tickPath = useDerivedValue(() => {
      const builder = Skia.PathBuilder.Make();
      const scale = yScale.value;

      for (const value of ticks.value.values) {
        const y = scaleToRange(scale, value);

        if (isInScaleRange(scale, y, 0.5)) {
          builder.moveTo(axisX, y);
          builder.lineTo(tickEndX, y);
        }
      }

      return builder.detach();
    }, [yScale, ticks, axisX, tickEndX]);

    // Фон — по самой широкой подписи.
    const backgroundWidth = useDerivedValue(
      () => labels.value.widths.reduce((max, w) => Math.max(max, w), 0) + 16,
      [labels],
    );
    const backgroundX = useDerivedValue(() => {
      const width = backgroundWidth.value;

      return isRight
        ? isOut
          ? axisX
          : axisX - width
        : isOut
          ? axisX - width
          : axisX;
    }, [backgroundWidth, isRight, isOut, axisX]);

    if (!visible || !font) return null;

    return (
      <Group>
        {background && (
          <Rect
            x={backgroundX}
            y={plot.top}
            width={backgroundWidth}
            height={plot.height}
            color={background}
          />
        )}
        {showAxisLine && (
          <Line
            p1={vec(axisX, plot.top)}
            p2={vec(axisX, plot.bottom)}
            color={color}
            strokeWidth={lineWidth}
          />
        )}
        {showTicks && (
          <Path
            path={tickPath}
            style={"stroke"}
            color={color}
            strokeWidth={lineWidth}
          />
        )}
        <AxisLabelsNode
          labels={labels}
          scale={yScale}
          place={place}
          font={font}
          fontSize={fontSize}
          color={labelColor}
          background={labelBackground}
          hideOverlapping={hideOverlapping}
          isHorizontal={false}
        />
      </Group>
    );
  },
);
