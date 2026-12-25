import { Circle, Text } from "@shopify/react-native-skia";
import React, { FC } from "react";
import { useDerivedValue } from "react-native-reanimated";

import { tooltipRowLayout } from "./tooltip-row-layout";
import type { TooltipRowProps } from "./types";

const HIDDEN_COLOR = "transparent";

/** Строка тултипа по индексу: место постоянно, текст и цвет — на UI-потоке. */
export const TooltipRow: FC<TooltipRowProps> = ({
  index,
  content,
  font,
  fontSize,
  textColor,
  paddingX,
  paddingY,
  rowHeight,
  dotRadius,
}) => {
  const layout = tooltipRowLayout(0, 0, index, {
    paddingX,
    paddingY,
    rowHeight,
    dotRadius,
    fontSize,
  });

  const text = useDerivedValue(
    () => content.value.rows[index]?.text ?? "",
    [content, index],
  );
  const dotColor = useDerivedValue(
    () => content.value.rows[index]?.color ?? HIDDEN_COLOR,
    [content, index],
  );

  return (
    <>
      <Circle
        cx={layout.dotX}
        cy={layout.dotY}
        r={dotRadius}
        color={dotColor}
      />
      <Text
        x={layout.textX}
        y={layout.textY}
        text={text}
        font={font}
        color={textColor}
      />
    </>
  );
};
