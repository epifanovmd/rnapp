import type { PointColumns } from "../data/point-columns";

/** Уровни детализации серии: `[0]` — исходные данные, далее каждый вдвое реже. */
export type LodLevels = PointColumns[];

/** Видимый срез уровня: индексы включительно, с одной точкой за каждым краем. */
export interface VisibleSlice {
  level: number;
  from: number;
  to: number;
}

/** Меньше этого уровень не прореживается дальше. */
const MIN_LEVEL_LENGTH = 64;

/** Корзина прореживания: из 4 точек остаются минимум и максимум в порядке по X. */
const BUCKET = 4;

/**
 * Следующий уровень: min-max каждой корзины — пики не теряются. Корзина
 * целиком из разрыва остаётся разрывом; разрыв уже корзины (пары пикселей
 * на экране) на этом уровне не виден.
 */
const decimate = ({ xs, ys }: PointColumns): PointColumns => {
  "worklet";

  const count = xs.length;
  const capacity = Math.ceil(count / BUCKET) * 2;
  const nextXs = new Float64Array(capacity);
  const nextYs = new Float64Array(capacity);
  let length = 0;

  for (let start = 0; start < count; start += BUCKET) {
    const end = Math.min(start + BUCKET, count);
    let minIndex = start;
    let maxIndex = start;
    let min = Infinity;
    let max = -Infinity;

    for (let index = start; index < end; index++) {
      const y = ys[index];

      if (y < min) {
        min = y;
        minIndex = index;
      }
      if (y > max) {
        max = y;
        maxIndex = index;
      }
    }

    // В разрыве остаются оба края: он редеет вдвое, как и данные вокруг.
    if (min > max) maxIndex = end - 1;

    const first = Math.min(minIndex, maxIndex);

    nextXs[length] = xs[first];
    nextYs[length++] = ys[first];

    if (minIndex !== maxIndex) {
      const second = Math.max(minIndex, maxIndex);

      nextXs[length] = xs[second];
      nextYs[length++] = ys[second];
    }
  }

  return length === capacity
    ? { xs: nextXs, ys: nextYs }
    : { xs: nextXs.slice(0, length), ys: nextYs.slice(0, length) };
};

/**
 * Пирамида min-max прореживания: каждый уровень примерно вдвое короче
 * предыдущего, пока не станет короче `MIN_LEVEL_LENGTH * 2`. Сумма длин
 * уровней ≈ длина данных; строится один раз на смену данных.
 */
export const buildLodLevels = (data: PointColumns): LodLevels => {
  "worklet";

  const levels: LodLevels = [data];
  let previous = data;

  while (previous.xs.length > MIN_LEVEL_LENGTH * 2) {
    const next = decimate(previous);

    if (next.xs.length >= previous.xs.length) break;
    levels.push(next);
    previous = next;
  }

  return levels;
};

/** Первый индекс точки с `x >= value` (длина массива, если таких нет). */
export const lowerBoundX = (xs: Float64Array, value: number): number => {
  "worklet";

  let low = 0;
  let high = xs.length;

  while (low < high) {
    const mid = Math.floor((low + high) / 2);

    if (xs[mid] < value) {
      low = mid + 1;
    } else {
      high = mid;
    }
  }

  return low;
};

/** Последний индекс точки с `x <= value` (-1, если таких нет). */
export const upperBoundX = (xs: Float64Array, value: number): number => {
  "worklet";

  let low = 0;
  let high = xs.length;

  while (low < high) {
    const mid = Math.floor((low + high) / 2);

    if (xs[mid] <= value) {
      low = mid + 1;
    } else {
      high = mid;
    }
  }

  return low - 1;
};

/** Индекс ближайшей по X точки (-1 для пустого массива). */
export const nearestIndexX = (xs: Float64Array, value: number): number => {
  "worklet";

  if (xs.length === 0) {
    return -1;
  }

  const index = lowerBoundX(xs, value);

  if (index >= xs.length) return xs.length - 1;
  if (
    index > 0 &&
    Math.abs(xs[index - 1] - value) <= Math.abs(xs[index] - value)
  ) {
    return index - 1;
  }

  return index;
};

/**
 * Срез уровня для окна `[start, end]`: уровень — самый подробный, где точек
 * в окне не больше `maxPoints`; по одной точке за краями — линия уходит за
 * край, а не обрывается. `null` — данных нет.
 */
export const visibleSlice = (
  levels: LodLevels,
  start: number,
  end: number,
  maxPoints: number,
): VisibleSlice | null => {
  "worklet";

  const base = levels[0]?.xs;

  if (!base || base.length === 0) {
    return null;
  }

  const baseCount = upperBoundX(base, end) - lowerBoundX(base, start) + 1;
  let level = 0;

  if (maxPoints > 0 && baseCount > maxPoints) {
    level = Math.min(
      Math.ceil(Math.log2(baseCount / maxPoints)),
      levels.length - 1,
    );
  }

  const { xs } = levels[level];
  const from = Math.max(lowerBoundX(xs, start) - 1, 0);
  const to = Math.min(upperBoundX(xs, end) + 1, xs.length - 1);

  return { level, from, to };
};

/**
 * Min/max по Y точек среза, попавших в окно `[start, end]`; если в окне нет
 * ни одной точки (окно между соседними) — по точкам среза за краями.
 */
export const sliceExtent = (
  { xs, ys }: PointColumns,
  slice: VisibleSlice,
  start: number,
  end: number,
): [number, number] | null => {
  "worklet";

  let min = Infinity;
  let max = -Infinity;
  let outerMin = Infinity;
  let outerMax = -Infinity;

  for (let index = slice.from; index <= slice.to; index++) {
    const x = xs[index];
    const y = ys[index];

    if (x >= start && x <= end) {
      if (y < min) min = y;
      if (y > max) max = y;
    } else {
      if (y < outerMin) outerMin = y;
      if (y > outerMax) outerMax = y;
    }
  }

  if (min <= max) {
    return [min, max];
  }

  return outerMin <= outerMax ? [outerMin, outerMax] : null;
};
