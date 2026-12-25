import { Skia, SkPath } from "@shopify/react-native-skia";

import type { BandFrame, LinearScale } from "../../core";
import { candleShape, CandleVariant } from "./candle-layout";
import type { CandleLevel } from "./candle-levels";

export interface CandlePathInput {
  level: CandleLevel;
  frame: BandFrame;
  xScale: LinearScale;
  yScale: LinearScale;
}

/** Один путь на все видимые растущие или падающие свечи. */
export const buildCandlesPath = (
  { level, frame, xScale, yScale }: CandlePathInput,
  isUp: boolean,
  variant: CandleVariant,
  lineWidth: number,
): SkPath => {
  "worklet";

  const builder = Skia.PathBuilder.Make();

  for (let index = frame.from; index <= frame.to; index++) {
    const shape = candleShape(
      level,
      index,
      frame,
      xScale,
      yScale,
      variant,
      lineWidth,
    );

    if (!shape || shape.isUp !== isUp) continue;

    for (const rect of shape.rects) builder.addRect(rect);
    // Обратный обход вырезает середину тела.
    if (shape.hole) builder.addRect(shape.hole, true);
  }

  return builder.detach();
};
