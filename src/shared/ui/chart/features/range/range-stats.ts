/** Сводка по точкам диапазона. */
export interface RangeStats {
  left: number;
  right: number;
  delta: number;
  deltaPct: number;
  min: number;
  max: number;
  avg: number;
}

/** Сводка по точкам `[from, to]`; `null` — диапазон пуст или вне данных. */
export const computeRangeStats = (
  data: { y: number }[],
  from: number,
  to: number,
): RangeStats | null => {
  if (from < 0 || to >= data.length || from >= to) return null;

  let min = Infinity;
  let max = -Infinity;
  let sum = 0;

  for (let index = from; index <= to; index++) {
    const { y } = data[index];

    if (y < min) min = y;
    if (y > max) max = y;
    sum += y;
  }

  const first = data[from].y;
  const last = data[to].y;

  return {
    left: from,
    right: to,
    delta: last - first,
    deltaPct: first !== 0 ? ((last - first) / Math.abs(first)) * 100 : 0,
    min,
    max,
    avg: Math.round(sum / (to - from + 1)),
  };
};
