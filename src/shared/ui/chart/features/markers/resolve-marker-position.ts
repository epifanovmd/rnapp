import type {
  ChartPadding,
  ChartYAxisId,
  LinearScale,
  SeriesColumns,
} from "../../core";
import { nearestIndexX, scaleToRange } from "../../core";
import type { MarkerAnchor } from "./types";

/** Разрешает MarkerAnchor в пиксельные координаты или null. */
export const resolveMarkerPosition = (
  anchor: MarkerAnchor,
  series: SeriesColumns[],
  xScale: LinearScale,
  yScales: Record<ChartYAxisId, LinearScale>,
  padding: ChartPadding,
): { x: number; y: number } | null => {
  "worklet";

  if (anchor.kind === "pixel") {
    return { x: padding.left + anchor.x, y: padding.top + anchor.y };
  }

  if (anchor.kind === "domain") {
    return {
      x: scaleToRange(xScale, anchor.x),
      y: scaleToRange(yScales[anchor.yAxis ?? "left"], anchor.y),
    };
  }

  const target = series.find(item => item.id === anchor.seriesId);

  if (!target) {
    return null;
  }

  const { xs, ys } = target.levels[0];
  const index = nearestIndexX(xs, anchor.x);

  return index < 0 || Number.isNaN(ys[index])
    ? null
    : {
        x: scaleToRange(xScale, xs[index]),
        y: scaleToRange(yScales[target.yAxis], ys[index]),
      };
};
