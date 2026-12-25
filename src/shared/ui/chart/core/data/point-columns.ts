import type { ChartDatum } from "../types";

/** Цены свечей; недостающие заполнены ценой закрытия, у разрыва — `NaN`. */
export interface CandleColumns {
  opens: Float64Array;
  highs: Float64Array;
  lows: Float64Array;
}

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
  /** Свечи: `ys` — закрытие. */
  candles?: CandleColumns;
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

/** Экстент готовых колонок. */
export const columnsExtent = ({
  xs,
  ys,
  bases,
  candles,
}: PointColumns): PointExtent => {
  let { xMin, xMax, yMin, yMax } = EMPTY_EXTENT;

  for (let index = 0; index < xs.length; index++) {
    if (xs[index] < xMin) xMin = xs[index];
    if (xs[index] > xMax) xMax = xs[index];
    if (ys[index] < yMin) yMin = ys[index];
    if (ys[index] > yMax) yMax = ys[index];
    if (candles) {
      if (candles.lows[index] < yMin) yMin = candles.lows[index];
      if (candles.highs[index] > yMax) yMax = candles.highs[index];
    }
    if (bases) {
      if (bases[index] < yMin) yMin = bases[index];
      if (bases[index] > yMax) yMax = bases[index];
    }
  }

  return { xMin, xMax, yMin, yMax };
};

const packCandles = (data: ChartDatum[], ys: Float64Array): CandleColumns => {
  const count = data.length;
  const opens = new Float64Array(count);
  const highs = new Float64Array(count);
  const lows = new Float64Array(count);

  for (let index = 0; index < count; index++) {
    const close = ys[index];

    if (Number.isNaN(close)) {
      opens[index] = highs[index] = lows[index] = NaN;
      continue;
    }

    const { open = close, high = close, low = close } = data[index];

    opens[index] = open;
    highs[index] = Math.max(high, open, close);
    lows[index] = Math.min(low, open, close);
  }

  return { opens, highs, lows };
};

/** Точки серии — в колонки, экстент — тем же проходом. */
export const packPoints = (
  data: ChartDatum[],
): { columns: PointColumns; extent: PointExtent } => {
  const count = data.length;
  const xs = new Float64Array(count);
  const ys = new Float64Array(count);
  // По первой точке: читать отсутствующее поле у каждой заметно дорого.
  const isCandles = data[0]?.open !== undefined;
  const bases =
    isCandles || data[0]?.low === undefined
      ? undefined
      : new Float64Array(count);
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

  if (isCandles) {
    const candles = packCandles(data, ys);
    const columns = { xs, ys, candles };

    return { columns, extent: columnsExtent(columns) };
  }

  return { columns: { xs, ys, bases }, extent: { xMin, xMax, yMin, yMax } };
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
