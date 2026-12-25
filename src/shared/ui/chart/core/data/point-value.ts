import type { ChartDatum, ChartPoint } from "../types";

/** У точки есть значение — не разрыв. */
export const hasValue = (datum: ChartDatum | undefined): datum is ChartPoint =>
  datum !== undefined && datum.y !== null && !Number.isNaN(datum.y);

/** Индекс последней точки со значением (-1, если таких нет). */
export const lastValueIndex = (ys: ArrayLike<number>): number => {
  "worklet";

  let index = ys.length - 1;

  while (index >= 0 && Number.isNaN(ys[index])) index--;

  return index;
};
