import type { PointColumns } from "../../core/data/point-columns";

/** Чем заменяются соседние столбцы, слитые в один при отдалении. */
export type BarAggregate = "max" | "avg";

/** Столбцы одного масштаба: на уровне `k` каждый объединяет `2^k` точек. */
export interface BarLevel {
  /** Центры столбцов, домен X. */
  xs: Float64Array;
  /** Верх (для отрицательных — низ) столбца; `NaN` — данных нет. */
  ys: Float64Array;
  /** Начало столбца в стопке; не задано — от базовой линии. */
  bases?: Float64Array;
  /** Номер цвета в палитре; не задан — цвет один. */
  colors?: Uint8Array;
}

/** Меньше этого уровень не укрупняется. */
const MIN_LEVEL_LENGTH = 32;

const mergeValues = (a: number, b: number, aggregate: BarAggregate): number => {
  if (Number.isNaN(a)) return b;
  if (Number.isNaN(b)) return a;
  if (aggregate === "avg") return (a + b) / 2;

  return Math.abs(b) > Math.abs(a) ? b : a;
};

const mergePairs = (
  { xs, ys, bases, colors }: BarLevel,
  aggregate: BarAggregate,
): BarLevel => {
  const count = Math.ceil(xs.length / 2);
  const nextXs = new Float64Array(count);
  const nextYs = new Float64Array(count);
  const nextBases = bases && new Float64Array(count);
  const nextColors = colors && new Uint8Array(count);

  for (let index = 0; index < count; index++) {
    const left = index * 2;
    const right = Math.min(left + 1, xs.length - 1);

    nextXs[index] = (xs[left] + xs[right]) / 2;
    nextYs[index] = mergeValues(ys[left], ys[right], aggregate);
    if (bases && nextBases) {
      nextBases[index] = mergeValues(bases[left], bases[right], aggregate);
    }
    if (colors && nextColors) {
      // Цвет — той точки, чьё значение показано.
      nextColors[index] = Object.is(nextYs[index], ys[right])
        ? colors[right]
        : colors[left];
    }
  }

  return { xs: nextXs, ys: nextYs, bases: nextBases, colors: nextColors };
};

/**
 * Уровни укрупнения столбцов: каждый вдвое короче предыдущего. В стопке —
 * всегда среднее: только оно сохраняет стык соседних отрезков.
 */
export const buildBarLevels = (
  { xs, ys, bases }: PointColumns,
  aggregate: BarAggregate,
  colors?: Uint8Array,
): BarLevel[] => {
  const mode = bases ? "avg" : aggregate;
  const levels: BarLevel[] = [{ xs, ys, bases, colors }];

  while (levels[levels.length - 1].xs.length > MIN_LEVEL_LENGTH * 2) {
    levels.push(mergePairs(levels[levels.length - 1], mode));
  }

  return levels;
};
