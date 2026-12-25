import { Skia, SkPath } from "@shopify/react-native-skia";

import type { BandFrame, LinearScale } from "../../core";
import { BarRect, barRect } from "./bar-layout";
import type { BarLevel } from "./bar-levels";

export interface BarPathInput {
  level: BarLevel;
  frame: BandFrame;
  xScale: LinearScale;
  yScale: LinearScale;
  baselineY: number;
  /** Скругление дальнего края, px. */
  radius: number;
}

type PathBuilder = ReturnType<typeof Skia.PathBuilder.Make>;

const addBar = (builder: PathBuilder, rect: BarRect, radius: number): void => {
  "worklet";

  const corner = Math.min(radius, rect.width / 2, rect.height);

  if (corner <= 0) {
    builder.addRect(rect);

    return;
  }

  const rounded = { x: corner, y: corner };
  const square = { x: 0, y: 0 };

  builder.addRRect({
    rect,
    topLeft: rect.up ? rounded : square,
    topRight: rect.up ? rounded : square,
    bottomRight: rect.up ? square : rounded,
    bottomLeft: rect.up ? square : rounded,
  });
};

/** Один путь на все видимые столбцы цвета `colorIndex`. */
export const buildBarsPath = (
  { level, frame, xScale, yScale, baselineY, radius }: BarPathInput,
  colorIndex: number,
): SkPath => {
  "worklet";

  const builder = Skia.PathBuilder.Make();

  for (let index = frame.from; index <= frame.to; index++) {
    if ((level.colors ? level.colors[index] : 0) !== colorIndex) continue;

    const rect = barRect(level, index, frame, xScale, yScale, baselineY);

    if (rect) addBar(builder, rect, radius);
  }

  return builder.detach();
};

/** Путь одного столбца — для выделения активного. */
export const buildBarPath = (
  { level, frame, xScale, yScale, baselineY, radius }: BarPathInput,
  index: number,
): SkPath => {
  "worklet";

  const builder = Skia.PathBuilder.Make();
  const rect = barRect(level, index, frame, xScale, yScale, baselineY);

  if (rect) addBar(builder, rect, radius);

  return builder.detach();
};
