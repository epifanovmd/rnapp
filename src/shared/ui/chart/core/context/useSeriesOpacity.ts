import { useChartSeries } from "./chart-series-context";

/** Непрозрачность серии: остальные приглушены, пока выделена одна. */
export const useSeriesOpacity = (seriesId: string): number => {
  const { activeSeriesId, dimmedOpacity } = useChartSeries();

  return activeSeriesId === undefined || activeSeriesId === seriesId
    ? 1
    : dimmedOpacity;
};
