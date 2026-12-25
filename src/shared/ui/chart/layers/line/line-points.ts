import type { PointColumns } from "../../core/data/point-columns";
import type { VisibleSlice } from "../../core/lod/lod";
import {
  isInScaleRange,
  LinearScale,
  scaleToRange,
} from "../../core/scale/linear-scale";

/**
 * Точки данных в окне, px. Пусто, если они прорежены или стоят теснее
 * `minSpacing`: кружки слились бы в толстую линию.
 */
export const visiblePoints = (
  { xs, ys }: PointColumns,
  slice: VisibleSlice,
  xScale: LinearScale,
  yScale: LinearScale,
  minSpacing: number,
): { x: number; y: number }[] => {
  "worklet";

  const points: { x: number; y: number }[] = [];
  const count = slice.to - slice.from;

  if (slice.level > 0) return points;
  if (count > 0) {
    const width = Math.abs(
      scaleToRange(xScale, xs[slice.to]) - scaleToRange(xScale, xs[slice.from]),
    );

    if (width / count < minSpacing) return points;
  }

  for (let index = slice.from; index <= slice.to; index++) {
    if (Number.isNaN(ys[index])) continue;

    const x = scaleToRange(xScale, xs[index]);

    if (isInScaleRange(xScale, x, 1)) {
      points.push({ x, y: scaleToRange(yScale, ys[index]) });
    }
  }

  return points;
};
