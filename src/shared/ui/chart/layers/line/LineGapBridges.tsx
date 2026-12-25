import { DashPathEffect, Path } from "@shopify/react-native-skia";
import React, { FC } from "react";
import { DerivedValue, useDerivedValue } from "react-native-reanimated";

import {
  ChunkPath,
  DASH_PRESETS,
  emptyPath,
  projectBridges,
  useChartGeometry,
} from "../../core";
import type { LineGapStyle } from "./types";

interface LineGapBridgesProps {
  chunk: DerivedValue<ChunkPath | null>;
  gapStyle: LineGapStyle;
  color: DerivedValue<string>;
  strokeWidth: number;
}

/** Отрезки между краями разрывов серии. */
export const LineGapBridges: FC<LineGapBridgesProps> = ({
  chunk,
  gapStyle,
  color,
  strokeWidth,
}) => {
  const { xScale, yScale } = useChartGeometry();
  const path = useDerivedValue(
    () =>
      chunk.value
        ? projectBridges(chunk.value, xScale.value, yScale.value)
        : emptyPath(),
    [chunk, xScale, yScale],
  );
  const intervals =
    gapStyle.dashArray ?? DASH_PRESETS[gapStyle.lineType ?? "dashed"];

  return (
    <Path
      path={path}
      style={"stroke"}
      strokeWidth={gapStyle.strokeWidth ?? strokeWidth}
      color={gapStyle.color ?? color}
      opacity={gapStyle.opacity ?? 0.5}
    >
      {intervals && <DashPathEffect intervals={intervals} />}
    </Path>
  );
};
