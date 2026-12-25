import type { ChartDatum } from "../types";

/** Точки, по которым ходит программа чтения с экрана: индексы и шаг. */
export interface PointStops {
  from: number;
  to: number;
  step: number;
}

/** Больше остановок на окно не бывает — иначе до края не дойти. */
const MAX_STOPS = 20;

const firstIndexFrom = (data: ChartDatum[], x: number): number => {
  let low = 0;
  let high = data.length;

  while (low < high) {
    const middle = Math.floor((low + high) / 2);

    if (data[middle].x < x) low = middle + 1;
    else high = middle;
  }

  return low;
};

/** Остановки в видимом окне `[start, end]`; `null` — точек в нём нет. */
export const resolvePointStops = (
  data: ChartDatum[],
  start: number,
  end: number,
): PointStops | null => {
  const from = firstIndexFrom(data, start);
  const after = firstIndexFrom(data, end);
  const to = data[after]?.x === end ? after : after - 1;

  return to < from
    ? null
    : { from, to, step: Math.max(Math.ceil((to - from + 1) / MAX_STOPS), 1) };
};

/**
 * Следующая остановка. Без текущей или за окном — с края: вперёд от начала,
 * назад от конца.
 */
export const nextPointStop = (
  { from, to, step }: PointStops,
  current: number | null,
  direction: "forward" | "backward",
): number => {
  if (current === null || current < from || current > to) {
    return direction === "forward" ? from : to;
  }

  return direction === "forward"
    ? Math.min(current + step, to)
    : Math.max(current - step, from);
};
