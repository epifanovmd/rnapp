import { hasValue } from "../data/point-value";
import type { IChartSeries } from "../types";

/**
 * Что показывать: заглушку первой загрузки, приглушённый график при
 * обновлении, пустое состояние или сам график.
 */
export type ChartStatus = "loading" | "refreshing" | "empty" | "ready";

export const resolveChartStatus = (
  series: IChartSeries[],
  isLoading: boolean,
): ChartStatus => {
  const hasData = series.some(item => item.data.some(hasValue));

  if (hasData) return isLoading ? "refreshing" : "ready";

  return isLoading ? "loading" : "empty";
};
