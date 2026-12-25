import { Glyphs, Path, Skia } from "@shopify/react-native-skia";
import React, { FC } from "react";
import {
  DerivedValue,
  SharedValue,
  useDerivedValue,
} from "react-native-reanimated";

import type { LinearScale, SkFont } from "../../core";
import { AxisLabelPlacer, layoutAxisLabels } from "./layout-axis-labels";
import type { AxisLabels } from "./useAxisLabels";

interface AxisLabelsNodeProps {
  labels: SharedValue<AxisLabels>;
  scale: DerivedValue<LinearScale>;
  place: AxisLabelPlacer;
  font: SkFont;
  fontSize: number;
  color: string;
  background?: string;
}

interface PositionedGlyph {
  id: number;
  pos: { x: number; y: number };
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
}) => {
  const placed = useDerivedValue(
    () => layoutAxisLabels(labels.value, scale.value, place),
    [labels, scale, place],
  );

  const glyphs = useDerivedValue(() => {
    const result: PositionedGlyph[] = [];

    for (const { index, x, y } of placed.value) {
      const run = labels.value.runs[index];

      if (!run) continue;

      for (let glyph = 0; glyph < run.ids.length; glyph++) {
        result.push({
          id: run.ids[glyph],
          pos: { x: x + run.offsets[glyph], y },
        });
      }
    }

    return result;
  }, [placed, labels]);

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
