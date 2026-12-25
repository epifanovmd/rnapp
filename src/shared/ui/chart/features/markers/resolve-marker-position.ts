import type {
  ChartPadding,
  ChartYAxisId,
  LinearScale,
  SeriesColumns,
} from "../../core";
import { isInScaleRange, nearestIndexX, scaleToRange } from "../../core";
import type { MarkerAnchor } from "./types";

/** Место маркера в пикселях; `null` — нет данных или точка за краем окна по X. */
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
    const x = scaleToRange(xScale, anchor.x);

    return isInScaleRange(xScale, x, 1)
      ? { x, y: scaleToRange(yScales[anchor.yAxis ?? "left"], anchor.y) }
      : null;
  }

  const target = series.find(item => item.id === anchor.seriesId);

  if (!target) {
    return null;
  }

  const { xs, ys } = target.levels[0];
  const index = nearestIndexX(xs, anchor.x);

  if (index < 0 || Number.isNaN(ys[index])) {
    return null;
  }

  const x = scaleToRange(xScale, xs[index]);

  return isInScaleRange(xScale, x, 1)
    ? { x, y: scaleToRange(yScales[target.yAxis], ys[index]) }
    : null;
};
