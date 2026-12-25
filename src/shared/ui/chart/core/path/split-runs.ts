import type { PointColumns } from "../data/point-columns";

/** Непрерывный отрезок точек со значениями: индексы включительно. */
export interface PointRun {
  from: number;
  to: number;
}

/** Делит точки на непрерывные отрезки по разрывам (`NaN`). */
export const splitRuns = (ys: Float64Array): PointRun[] => {
  "worklet";

  const runs: PointRun[] = [];
  let from = -1;

  for (let index = 0; index < ys.length; index++) {
    if (Number.isNaN(ys[index])) {
      if (from >= 0) runs.push({ from, to: index - 1 });
      from = -1;
    } else if (from < 0) {
      from = index;
    }
  }

  if (from >= 0) runs.push({ from, to: ys.length - 1 });

  return runs;
};

/** Только точки со значениями: линия идёт через разрывы. */
export const dropGaps = ({ xs, ys, bases }: PointColumns): PointColumns => {
  "worklet";

  const keptXs = new Float64Array(xs.length);
  const keptYs = new Float64Array(ys.length);
  const keptBases = bases && new Float64Array(ys.length);
  let length = 0;

  for (let index = 0; index < ys.length; index++) {
    if (!Number.isNaN(ys[index])) {
      keptXs[length] = xs[index];
      if (bases && keptBases) keptBases[length] = bases[index];
      keptYs[length++] = ys[index];
    }
  }

  return length === ys.length
    ? { xs, ys, bases }
    : {
        xs: keptXs.slice(0, length),
        ys: keptYs.slice(0, length),
        bases: keptBases?.slice(0, length),
      };
};

/**
 * Расширяет участок до ближайших точек со значениями: разрыв шире окна
 * должен соединяться с точками далеко за его краями.
 */
export const extendToValues = (
  ys: Float64Array,
  from: number,
  to: number,
): PointRun => {
  "worklet";

  let start = from;
  let end = to;

  while (start > 0 && Number.isNaN(ys[start])) start--;
  while (end < ys.length - 1 && Number.isNaN(ys[end])) end++;

  return { from: start, to: end };
};
