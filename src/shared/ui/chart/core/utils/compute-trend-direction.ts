import { lastValueIndex } from "../data/point-value";

export type TrendCompareMode = "first" | "previous" | "sma-3" | "sma-5";
export type TrendDirection = "up" | "down" | "flat";
export type TrendColorMap = Record<TrendDirection, string>;

const compareTwoValues = (last: number, base: number): TrendDirection => {
  "worklet";

  return last > base ? "up" : last < base ? "down" : "flat";
};

/** Последние `count` значений, новые — первыми; разрывы пропускаются. */
const lastValues = (ys: ArrayLike<number>, count: number): number[] => {
  "worklet";

  const values: number[] = [];

  for (
    let index = lastValueIndex(ys);
    index >= 0 && values.length < count;
    index--
  ) {
    if (!Number.isNaN(ys[index])) values.push(ys[index]);
  }

  return values;
};

const firstValue = (ys: ArrayLike<number>): number => {
  "worklet";

  let index = 0;

  while (index < ys.length && Number.isNaN(ys[index])) index++;

  return ys[index] ?? NaN;
};

const computeSmaTrend = (
  ys: ArrayLike<number>,
  window: number,
): TrendDirection | null => {
  "worklet";

  const values = lastValues(ys, window * 2);

  if (values.length < window * 2) {
    return null;
  }

  let currentSum = 0;
  let previousSum = 0;

  for (let i = 0; i < window; i++) {
    currentSum += values[i];
    previousSum += values[window + i];
  }

  return compareTwoValues(currentSum / window, previousSum / window);
};

/**
 * Определяет направление тренда на основе данных серии и режима сравнения.
 *
 * - `"first"` — последняя точка против первой (общий тренд за весь период).
 * - `"previous"` — последняя точка против предыдущей (мгновенное изменение, дефолт).
 * - `"sma-3"` — скользящее среднее последних 3 точек против предыдущих 3.
 * - `"sma-5"` — скользящее среднее последних 5 точек против предыдущих 5.
 */
export const computeTrendDirection = (
  ys: ArrayLike<number>,
  compare: TrendCompareMode,
): TrendDirection | null => {
  "worklet";

  const [last, previous] = lastValues(ys, 2);

  if (last === undefined || previous === undefined) {
    return null;
  }

  switch (compare) {
    case "first":
      return compareTwoValues(last, firstValue(ys));
    case "previous":
      return compareTwoValues(last, previous);
    case "sma-3":
      return computeSmaTrend(ys, 3);
    case "sma-5":
      return computeSmaTrend(ys, 5);
  }
};
