import { Group, RoundedRect, Text } from "@shopify/react-native-skia";
import React from "react";
import { useDerivedValue } from "react-native-reanimated";

import { LABEL_GAP, LABEL_PADDING_X, LABEL_PADDING_Y } from "../../core";
import type { CrosshairXLabelProps } from "./types";

export const CrosshairXLabel = React.memo(
  ({
    anchorX,
    edgeY,
    position,
    labelSide = "out",
    canvasWidth,
    canvasHeight,
    label,
    font,
    fontSize,
    background,
    textColor,
  }: CrosshairXLabelProps) => {
    const text = useDerivedValue(() => label.value.text, [label]);
    const opacity = useDerivedValue(() => (label.value.text ? 1 : 0), [label]);
    const boxWidth = useDerivedValue(
      () => label.value.width + LABEL_PADDING_X * 2,
      [label],
    );
    const boxHeight = fontSize + LABEL_PADDING_Y * 2;
    const isIn = labelSide === "in";
    const rawY =
      position === "top"
        ? isIn
          ? edgeY + LABEL_GAP
          : edgeY - boxHeight - LABEL_GAP
        : isIn
          ? edgeY - boxHeight - LABEL_GAP
          : edgeY + LABEL_GAP;
    const boxY = Math.min(
      Math.max(rawY, 0),
      Math.max(canvasHeight - boxHeight, 0),
    );

    const boxX = useDerivedValue(() => {
      const maxLeft = Math.max(0, canvasWidth - boxWidth.value);

      return Math.min(Math.max(anchorX.value - boxWidth.value / 2, 0), maxLeft);
    }, [anchorX, boxWidth, canvasWidth]);

    const textX = useDerivedValue(() => {
      const maxLeft = Math.max(0, canvasWidth - boxWidth.value);

      return Math.min(
        Math.max(anchorX.value - label.value.width / 2, 4),
        maxLeft + 4,
      );
    }, [anchorX, label, boxWidth, canvasWidth]);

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
        <Text
          x={textX}
          y={
            boxY +
            boxHeight -
            LABEL_PADDING_Y -
            fontSize * 0.22 /* Визуальное центрирование текста в чипе */
          }
          text={text}
          font={font}
          color={textColor}
        />
      </Group>
    );
  },
);
