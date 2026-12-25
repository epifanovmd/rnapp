import { Glyphs, Path, Skia } from "@shopify/react-native-skia";
import React, { FC } from "react";
import {
  DerivedValue,
  SharedValue,
  useDerivedValue,
} from "react-native-reanimated";

import { layoutGlyphs, LinearScale, SkFont } from "../../core";
import {
  AxisLabelPlacer,
  labelStride,
  layoutAxisLabels,
} from "./layout-axis-labels";
import type { AxisLabels } from "./useAxisLabels";

interface AxisLabelsNodeProps {
  labels: SharedValue<AxisLabels>;
  scale: DerivedValue<LinearScale>;
  place: AxisLabelPlacer;
  font: SkFont;
  fontSize: number;
  color: string;
  background?: string;
  /** Не рисовать подписи, которые наложились бы на соседние. */
  hideOverlapping: boolean;
  /** Подписи идут вдоль оси своей шириной (ось X), а не высотой. */
  isHorizontal: boolean;
}

/** Все подписи оси одним узлом глифов: позиции — на UI-потоке. */
export const AxisLabelsNode: FC<AxisLabelsNodeProps> = ({
  labels,
  scale,
  place,
  font,
  fontSize,
  color,
  background,
  hideOverlapping,
  isHorizontal,
}) => {
  const placed = useDerivedValue(() => {
    const { values, widths } = labels.value;
    const stride = hideOverlapping
      ? labelStride(
          values,
          isHorizontal ? widths : widths.map(() => fontSize),
          scale.value,
        )
      : 1;

    return layoutAxisLabels(labels.value, scale.value, place, stride);
  }, [labels, scale, place, hideOverlapping, isHorizontal, fontSize]);

  const glyphs = useDerivedValue(
    () => layoutGlyphs(labels.value.runs, placed.value),
    [placed, labels],
  );

  const hasBackground = background !== undefined;
  const boxes = useDerivedValue(() => {
    const builder = Skia.PathBuilder.Make();

    if (hasBackground) {
      for (const { index, x, y } of placed.value) {
        builder.addRRect({
          rect: {
            x: x - 4,
            y: y - fontSize - 1,
            width: (labels.value.widths[index] ?? 0) + 8,
            height: fontSize + 6,
          },
          rx: 3,
          ry: 3,
        });
      }
    }

    return builder.detach();
  }, [hasBackground, placed, labels, fontSize]);

  return (
    <>
      {background && <Path path={boxes} color={background} />}
      <Glyphs x={0} y={0} glyphs={glyphs} font={font} color={color} />
    </>
  );
};
