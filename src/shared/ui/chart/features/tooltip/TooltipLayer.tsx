import { Group, RoundedRect, Text } from "@shopify/react-native-skia";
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
  useChartGeometry,
  useChartGesture,
  useChartSeries,
  useChartTheme,
  useIndicesEffect,
} from "../../core";
import {
  buildTooltipContent,
  EMPTY_TOOLTIP,
  TooltipContent,
} from "./tooltip-content";
import { tooltipOrigin } from "./tooltip-position";
import { TooltipRow } from "./TooltipRow";
import type { ActiveTooltipPoint, TooltipLayerProps } from "./types";
import { useTooltipAnchor } from "./useTooltipAnchor";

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
  backgroundColor: backgroundColorProp,
  textColor: textColorProp,
  fontSize: fontSizeProp,
  fontFamily: fontFamilyProp,
  borderRadius = 8,
  borderColor,
  borderWidth = 1,
  paddingX = LABEL_PADDING_X,
  paddingY = LABEL_PADDING_Y,
  showDots = true,
  formatTitle,
  titleColor: titleColorProp,
  sortPoints,
  formatRow = defaultFormatRow,
  anchorToPoint = false,
  side = "top",
  showSecondTouch = true,
  onVisibilityChange,
}) => {
  const theme = useChartTheme();
  const backgroundColor = backgroundColorProp ?? theme.tooltipBackground;
  const textColor = textColorProp ?? theme.tooltipTextColor;
  const fontSize = fontSizeProp ?? theme.fontSize + 1;
  const fontFamily = fontFamilyProp ?? theme.fontFamily;
  const titleColor = titleColorProp ?? textColor;
  const { series } = useChartSeries();
  const { dimensions } = useChartGeometry();
  const { isActive } = useChartGesture();
  const { anchor, indices } = useTooltipAnchor({
    anchorToPoint,
    showSecondTouch,
  });

  const font = useMemo(
    () => matchChartFont(fontFamily, fontSize),
    [fontFamily, fontSize],
  );

  const titleFont = useMemo(
    () => matchChartFont(fontFamily, fontSize, "bold"),
    [fontFamily, fontSize],
  );

  const content = useSharedValue<TooltipContent>(EMPTY_TOOLTIP);
  const rowHeight = fontSize + 6;

  const updateContent = useCallback(
    ([first = -1, second = -1]: number[]) => {
      if (!font) return;

      content.value = buildTooltipContent(series, first, second, {
        font,
        formatRow,
        titleFont,
        formatTitle,
        sortPoints,
      });
    },
    [content, series, font, formatRow, titleFont, formatTitle, sortPoints],
  );

  useIndicesEffect(indices, updateContent, visible);

  const titleRows = formatTitle ? 1 : 0;
  const rowInset = showDots ? DOT_RADIUS * 2 + paddingX * 3 : paddingX * 2;

  const boxWidth = useDerivedValue(
    () =>
      Math.max(
        content.value.textWidth + rowInset,
        content.value.titleWidth + paddingX * 2,
      ),
    [content, rowInset, paddingX],
  );
  const boxHeight = useDerivedValue(
    () =>
      (Math.max(content.value.rows.length, 1) + titleRows) * rowHeight +
      paddingY * 2,
    [content, titleRows, rowHeight, paddingY],
  );
  const title = useDerivedValue(() => content.value.title, [content]);

  const opacity = useDerivedValue(
    () => (isActive.value && content.value.rows.length > 0 ? 1 : 0),
    [isActive, content],
  );
  const transform = useDerivedValue(() => {
    const { x, y } = tooltipOrigin(
      anchor.value,
      { width: boxWidth.value, height: boxHeight.value },
      dimensions,
      { placement, side, offset },
    );

    return [{ translateX: x }, { translateY: y }];
  }, [anchor, boxWidth, boxHeight, dimensions, placement, side, offset]);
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
        r={borderRadius}
        color={backgroundColor}
      />
      {borderColor && (
        <RoundedRect
          x={0}
          y={0}
          width={boxWidth}
          height={boxHeight}
          r={borderRadius}
          color={borderColor}
          style={"stroke"}
          strokeWidth={borderWidth}
        />
      )}
      {formatTitle && (
        <Text
          x={paddingX}
          y={paddingY + rowHeight / 2 + fontSize * 0.3}
          text={title}
          font={titleFont}
          color={titleColor}
        />
      )}
      {Array.from({ length: slotCount }, (_, index) => (
        <TooltipRow
          key={index}
          index={index}
          content={content}
          font={font}
          fontSize={fontSize}
          textColor={textColor}
          paddingX={paddingX}
          paddingY={paddingY}
          rowHeight={rowHeight}
          dotRadius={DOT_RADIUS}
          showDots={showDots}
          rowOffset={titleRows}
        />
      ))}
    </Group>
  );
};
