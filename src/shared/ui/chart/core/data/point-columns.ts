import type { ChartDatum } from "../types";

/**
 * Точки колонками; разрыв — `NaN` в `ys`. В worklet-ы уходят копией памяти, а
 * не пообъектной сериализацией, — на 100 000 точек это доли миллисекунды
 * вместо секунды.
 */
export interface PointColumns {
  xs: Float64Array;
  ys: Float64Array;
  /** Низ отрезка точки: в стопке или у диапазона (`ChartDatum.low`). */
  bases?: Float64Array;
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
  // По первой точке: читать отсутствующее поле у каждой заметно дорого.
  const bases =
    data[0]?.low === undefined ? undefined : new Float64Array(count);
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

    if (bases) {
      const { low } = data[index];

      // Без `low` или в разрыве — отрезок нулевой высоты.
      bases[index] = low === undefined || Number.isNaN(y) ? y : low;
      if (bases[index] < yMin) yMin = bases[index];
      if (bases[index] > yMax) yMax = bases[index];
    }
  }

  return { columns: { xs, ys, bases }, extent: { xMin, xMax, yMin, yMax } };
};

/** Экстент готовых колонок. */
export const columnsExtent = ({ xs, ys, bases }: PointColumns): PointExtent => {
  let { xMin, xMax, yMin, yMax } = EMPTY_EXTENT;

  for (let index = 0; index < xs.length; index++) {
    if (xs[index] < xMin) xMin = xs[index];
    if (xs[index] > xMax) xMax = xs[index];
    if (ys[index] < yMin) yMin = ys[index];
    if (ys[index] > yMax) yMax = ys[index];
    if (bases) {
      if (bases[index] < yMin) yMin = bases[index];
      if (bases[index] > yMax) yMax = bases[index];
    }
  }

  return { xMin, xMax, yMin, yMax };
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
