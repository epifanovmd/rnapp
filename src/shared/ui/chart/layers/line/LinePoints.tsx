import { Group, Path, Skia } from "@shopify/react-native-skia";
import React, { FC } from "react";
import { DerivedValue, useDerivedValue } from "react-native-reanimated";

import { useChartGeometry, useChartSeries, useSeriesYScale } from "../../core";
import { visiblePoints } from "./line-points";
import type { LinePointsStyle } from "./types";

const DEFAULT_RADIUS = 3;
const DEFAULT_MIN_SPACING = 12;

interface LinePointsProps extends LinePointsStyle {
  seriesId: string;
  lineColor: DerivedValue<string>;
}

/** Кружки на точках данных серии — одним путём. */
export const LinePoints: FC<LinePointsProps> = ({
  seriesId,
  lineColor,
  radius = DEFAULT_RADIUS,
  color,
  borderColor,
  borderWidth = 1.5,
  minSpacing = DEFAULT_MIN_SPACING,
}) => {
  const { seriesShared, slices } = useChartSeries();
  const { xScale } = useChartGeometry();
  const yScale = useSeriesYScale(seriesId);

  const path = useDerivedValue(() => {
    const builder = Skia.PathBuilder.Make();
    const columns = seriesShared.value.find(item => item.id === seriesId)
      ?.levels[0];
    const slice = slices.value.items.find(item => item.id === seriesId)?.slice;

    if (columns && slice) {
      for (const { x, y } of visiblePoints(
        columns,
        slice,
        xScale.value,
        yScale.value,
        minSpacing,
      )) {
        builder.addCircle(x, y, radius);
      }
    }

    return builder.detach();
  }, [seriesShared, slices, seriesId, xScale, yScale, minSpacing, radius]);

  return (
    <Group>
      <Path path={path} color={color ?? lineColor} />
      {borderColor && (
        <Path
          path={path}
          color={borderColor}
          style={"stroke"}
          strokeWidth={borderWidth}
        />
      )}
    </Group>
  );
};
