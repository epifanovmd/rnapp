import { Group, RoundedRect, Text } from "@shopify/react-native-skia";
import React from "react";
import { useDerivedValue } from "react-native-reanimated";

import { LABEL_GAP, LABEL_PADDING_X, LABEL_PADDING_Y } from "../../core";
import type { CrosshairYLabelProps } from "./types";

export const CrosshairYLabel = React.memo(
  ({
    anchorPoint,
    edgeX,
    canvasWidth,
    position,
    labelSide = "out",
    canvasHeight,
    label,
    font,
    fontSize,
    background,
    textColor,
  }: CrosshairYLabelProps) => {
    const text = useDerivedValue(() => label.value.text, [label]);
    const opacity = useDerivedValue(() => (label.value.text ? 1 : 0), [label]);
    const boxWidth = useDerivedValue(
      () => label.value.width + LABEL_PADDING_X * 2,
      [label],
    );
    const boxHeight = fontSize + LABEL_PADDING_Y * 2;
    const isIn = labelSide === "in";
    // Ящик растёт от края: наружу или внутрь графика.
    const growsLeft = (position === "right") === isIn;
    const boxX = useDerivedValue(() => {
      const raw = growsLeft
        ? edgeX - boxWidth.value - LABEL_GAP
        : edgeX + LABEL_GAP;

      return Math.min(
        Math.max(raw, 0),
        Math.max(canvasWidth - boxWidth.value, 0),
      );
    }, [growsLeft, edgeX, boxWidth, canvasWidth]);
    const textX = useDerivedValue(() => boxX.value + LABEL_PADDING_X, [boxX]);

    const maxTop = Math.max(0, canvasHeight - boxHeight);

    const boxY = useDerivedValue(
      () => Math.min(Math.max(anchorPoint.value.y - boxHeight / 2, 0), maxTop),
      [anchorPoint, boxHeight, maxTop],
    );

    const textY = useDerivedValue(
      () =>
        Math.min(
          Math.max(anchorPoint.value.y + fontSize * 0.3, fontSize + 2),
          canvasHeight - 2,
        ),
      [anchorPoint, fontSize, canvasHeight],
    );

    return (
      <Group opacity={opacity}>
        <RoundedRect
          x={boxX}
          y={boxY}
          width={boxWidth}
          height={boxHeight}
          r={4}
          color={background}
        />
        <Text x={textX} y={textY} text={text} font={font} color={textColor} />
      </Group>
    );
  },
);
