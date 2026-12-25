import { FC, useCallback } from "react";

import { useChartGeometry, useChartSeries } from "../context";
import { collectActivePoints } from "../hooks/useActivePoints";
import { useChartTapEffect } from "../hooks/useChartTapEffect";
import { nearestIndexX } from "../lod/lod";
import { scaleToDomain } from "../scale/linear-scale";
import type { ActivePoint } from "../types";

interface PointPressHandlerProps {
  onPointPress: (points: ActivePoint[]) => void;
}

/** Нажатие по области графика — точки, ближайшие к нему по X. */
export const PointPressHandler: FC<PointPressHandlerProps> = ({
  onPointPress,
}) => {
  const { series, seriesShared } = useChartSeries();
  const { xScale, plot } = useChartGeometry();

  const hitTest = useCallback(
    (x: number, y: number) => {
      "worklet";

      const isInside =
        x >= plot.left && x <= plot.right && y >= plot.top && y <= plot.bottom;
      const xs = seriesShared.value[0]?.levels[0].xs;

      return isInside && xs
        ? nearestIndexX(xs, scaleToDomain(xScale.value, x))
        : -1;
    },
    [plot, seriesShared, xScale],
  );
  const handleHit = useCallback(
    (index: number) => {
      const points = collectActivePoints(series, index);

      if (points) onPointPress(points);
    },
    [series, onPointPress],
  );

  useChartTapEffect(hitTest, handleHit, true);

  return null;
};
