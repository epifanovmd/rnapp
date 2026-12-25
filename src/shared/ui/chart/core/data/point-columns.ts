import type { ChartDatum } from "../types";

/**
 * Точки колонками; разрыв — `NaN` в `ys`: в worklet-ы уходят копией памяти, а не пообъектной
 * сериализацией, — на 100 000 точек это доли миллисекунды вместо секунды.
 */
export interface PointColumns {
  xs: Float64Array;
  ys: Float64Array;
}

/** Экстент точек по осям; у пустых данных — `Infinity`/`-Infinity`. */
export interface PointExtent {
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
}

export const EMPTY_EXTENT: PointExtent = {
  xMin: Infinity,
  xMax: -Infinity,
  yMin: Infinity,
  yMax: -Infinity,
};

/** Точки серии — в колонки, экстент — тем же проходом. */
export const packPoints = (
  data: ChartDatum[],
): { columns: PointColumns; extent: PointExtent } => {
  const count = data.length;
  const xs = new Float64Array(count);
  const ys = new Float64Array(count);
  let { xMin, xMax, yMin, yMax } = EMPTY_EXTENT;

  for (let index = 0; index < count; index++) {
    const { x } = data[index];
    const y = data[index].y ?? NaN;

    xs[index] = x;
    ys[index] = y;
    if (x < xMin) xMin = x;
    if (x > xMax) xMax = x;
    if (y < yMin) yMin = y;
    if (y > yMax) yMax = y;
  }

  return { columns: { xs, ys }, extent: { xMin, xMax, yMin, yMax } };
};

/** Общий экстент нескольких наборов точек. */
export const mergeExtents = (extents: PointExtent[]): PointExtent =>
  extents.reduce(
    (total, extent) => ({
      xMin: Math.min(total.xMin, extent.xMin),
      xMax: Math.max(total.xMax, extent.xMax),
      yMin: Math.min(total.yMin, extent.yMin),
      yMax: Math.max(total.yMax, extent.yMax),
    }),
    EMPTY_EXTENT,
  );
