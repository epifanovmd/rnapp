import { Group, RoundedRect } from "@shopify/react-native-skia";
import React, { useCallback, useMemo } from "react";
import {
  useAnimatedReaction,
  useDerivedValue,
  useSharedValue,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import type { ChartLayerComponent } from "../../core";
import {
  LABEL_PADDING_X,
  LABEL_PADDING_Y,
  matchChartFont,
  scaleToRange,
  useChartActiveIndices,
  useChartGeometry,
  useChartGesture,
  useChartSeries,
  useIndicesEffect,
  useSeriesYScale,
} from "../../core";
import {
  buildTooltipContent,
  EMPTY_TOOLTIP,
  TooltipContent,
} from "./tooltip-content";
import { TooltipRow } from "./TooltipRow";
import type { ActiveTooltipPoint, TooltipLayerProps } from "./types";

const DOT_RADIUS = 4;

const defaultFormatRow = (point: ActiveTooltipPoint) => {
  const { x, y, label } = point.datum;

  return label
    ? `${point.series.label ?? point.series.id}: ${label} (x=${x}, y=${y})`
    : `${point.series.label ?? point.series.id}: x=${x}, y=${y}`;
};

export const TooltipLayer: ChartLayerComponent<TooltipLayerProps> = ({
  visible = true,
  placement = "above-left",
  offset = 12,
  backgroundColor = "rgba(15, 23, 42, 0.92)",
  textColor = "#FFFFFF",
  fontSize = 12,
  fontFamily = "System",
  formatRow = defaultFormatRow,
  anchorToPoint = false,
  side = "top",
  showSecondTouch = true,
  onVisibilityChange,
}) => {
  const { series, seriesShared } = useChartSeries();
  const { dimensions, xScale } = useChartGeometry();
  // Привязка — к точке первой серии, см. `anchorToPoint`.
  const yScale = useSeriesYScale(series[0]?.id);
  const { touchX, touchY, isActive, touchX2, touchY2, isSecondActive } =
    useChartGesture();
  const { activeIndices, activeIndices2 } = useChartActiveIndices();

  const font = useMemo(
    () => matchChartFont(fontFamily, fontSize),
    [fontFamily, fontSize],
  );

  const content = useSharedValue<TooltipContent>(EMPTY_TOOLTIP);
  const rowHeight = fontSize + 6;

  const pair = useDerivedValue(
    () => [
      activeIndices.value[0] ?? -1,
      showSecondTouch ? (activeIndices2.value[0] ?? -1) : -1,
    ],
    [activeIndices, activeIndices2, showSecondTouch],
  );

  const updateContent = useCallback(
    (indices: number[]) => {
      if (!font) return;

      content.value = buildTooltipContent(
        series,
        indices[0] ?? -1,
        indices[1] ?? -1,
        { font, formatRow },
      );
    },
    [content, series, font, formatRow],
  );

  useIndicesEffect(pair, updateContent, visible);

  const boxWidth = useDerivedValue(
    () => content.value.textWidth + DOT_RADIUS * 2 + LABEL_PADDING_X * 3,
    [content],
  );
  const boxHeight = useDerivedValue(
    () =>
      Math.max(content.value.rows.length, 1) * rowHeight + LABEL_PADDING_Y * 2,
    [content, rowHeight],
  );

  const anchorPoint = useDerivedValue(() => {
    const resolve = (index: number, x: number, y: number) => {
      const columns = seriesShared.value[0]?.levels[0];

      return anchorToPoint &&
        columns &&
        index >= 0 &&
        !Number.isNaN(columns.ys[index] ?? NaN)
        ? {
            x: scaleToRange(xScale.value, columns.xs[index]),
            y: scaleToRange(yScale.value, columns.ys[index]),
          }
        : { x, y };
    };

    const first = resolve(
      activeIndices.value[0] ?? -1,
      touchX.value,
      touchY.value,
    );

    if (!showSecondTouch || !isSecondActive.value) {
      return first;
    }

    const second = resolve(
      activeIndices2.value[0] ?? -1,
      touchX2.value,
      touchY2.value,
    );

    return { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 };
  }, [
    anchorToPoint,
    showSecondTouch,
    activeIndices,
    activeIndices2,
    seriesShared,
    xScale,
    yScale,
    touchX,
    touchY,
    touchX2,
    touchY2,
    isSecondActive,
  ]);

  const boxX = useDerivedValue(() => {
    const minLeft = dimensions.padding.left;
    const maxLeft = Math.max(
      minLeft,
      dimensions.width - dimensions.padding.right - boxWidth.value,
    );

    if (placement === "top-left") {
      return minLeft;
    }

    if (placement === "top-right") {
      return maxLeft;
    }

    if (placement === "above-left") {
      const leftOfFinger = anchorPoint.value.x - boxWidth.value - offset;
      const x =
        leftOfFinger >= minLeft ? leftOfFinger : anchorPoint.value.x + offset;

      return Math.min(Math.max(x, minLeft), maxLeft);
    }

    let rawLeft = anchorPoint.value.x - boxWidth.value / 2;

    if (side === "left") {
      rawLeft = anchorPoint.value.x - boxWidth.value - offset;
    } else if (side === "right") {
      rawLeft = anchorPoint.value.x + offset;
    }

    return Math.min(Math.max(rawLeft, minLeft), maxLeft);
  }, [anchorPoint, boxWidth, placement, side, offset, dimensions]);

  const boxY = useDerivedValue(() => {
    const minTop = dimensions.padding.top;
    const maxTop = Math.max(
      minTop,
      dimensions.height - dimensions.padding.bottom - boxHeight.value,
    );

    if (placement === "top-left" || placement === "top-right") {
      return minTop;
    }

    if (placement === "above-left") {
      const aboveFinger = anchorPoint.value.y - boxHeight.value - offset;

      return Math.min(Math.max(aboveFinger, minTop), maxTop);
    }

    let rawTop = anchorPoint.value.y - boxHeight.value / 2;

    if (side === "top") {
      rawTop = anchorPoint.value.y - boxHeight.value - offset;
    } else if (side === "bottom") {
      rawTop = anchorPoint.value.y + offset;
    }

    return Math.min(Math.max(rawTop, minTop), maxTop);
  }, [anchorPoint, boxHeight, placement, side, offset, dimensions]);

  const opacity = useDerivedValue(
    () => (isActive.value && content.value.rows.length > 0 ? 1 : 0),
    [isActive, content],
  );
  const transform = useDerivedValue(
    () => [{ translateX: boxX.value }, { translateY: boxY.value }],
    [boxX, boxY],
  );
  const slotCount = series.length * (showSecondTouch ? 2 : 1);

  useAnimatedReaction(
    () => isActive.value,
    (next, previous) => {
      if (next !== previous && onVisibilityChange) {
        scheduleOnRN(onVisibilityChange, next);
      }
    },
    [isActive, onVisibilityChange],
  );

  if (!visible || !font) {
    return null;
  }

  return (
    <Group opacity={opacity} transform={transform}>
      <RoundedRect
        x={0}
        y={0}
        width={boxWidth}
        height={boxHeight}
        r={8}
        color={backgroundColor}
      />
      {Array.from({ length: slotCount }, (_, index) => (
        <TooltipRow
          key={index}
          index={index}
          content={content}
          font={font}
          fontSize={fontSize}
          textColor={textColor}
          paddingX={LABEL_PADDING_X}
          paddingY={LABEL_PADDING_Y}
          rowHeight={rowHeight}
          dotRadius={DOT_RADIUS}
        />
      ))}
    </Group>
  );
};
