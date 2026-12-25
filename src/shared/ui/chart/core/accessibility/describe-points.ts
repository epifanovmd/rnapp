import { hasValue } from "../data/point-value";
import type { ActivePoint, IChartSeries } from "../types";

const describeValues = (points: ActivePoint[]): string =>
  points
    .map(({ series, datum }) => `${series.label ?? series.id}: ${datum.y}`)
    .join(". ");

/** Последние значения серий — пока точка не выбрана. */
export const describeSeries = (series: IChartSeries[]): string =>
  describeValues(
    series.flatMap(item => {
      const datum = item.data.findLast(hasValue);

      return datum ? [{ series: item, datum }] : [];
    }),
  );

/** Выбранная точка: подпись или номер и значения серий. */
export const describePoint = (
  points: ActivePoint[] | null,
  index: number,
  count: number,
): string => {
  const place = points?.[0]?.datum.label ?? `Точка ${index + 1} из ${count}`;

  return `${place}. ${points ? describeValues(points) : "Нет данных"}`;
};
