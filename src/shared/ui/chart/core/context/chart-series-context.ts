import { createContext, useContext } from "react";
import type { DerivedValue, SharedValue } from "react-native-reanimated";

import type { SeriesColumns } from "../data/series-columns";
import type { VisibleSlices } from "../hooks/useVisibleSlices";
import type { IChartSeries } from "../types";

/** Серии данных и их видимые срезы. */
export interface ChartSeriesContextValue {
  series: IChartSeries[];
  /** Точки серий колонками — в React; в worklet-ах — `seriesShared`. */
  columns: SeriesColumns[];
  /** Средний интервал между точками по X. */
  interval: number;
  /** Точки серий колонками — для worklet-ов. */
  seriesShared: SharedValue<SeriesColumns[]>;
  slices: DerivedValue<VisibleSlices>;
  /** Выделенная серия; остальные — с `dimmedOpacity`. */
  activeSeriesId?: string;
  dimmedOpacity: number;
}

export const ChartSeriesContext = createContext<ChartSeriesContextValue | null>(
  null,
);

export const useChartSeries = (): ChartSeriesContextValue => {
  const context = useContext(ChartSeriesContext);

  if (!context) {
    throw new Error("useChartSeries must be used inside <Chart>.");
  }

  return context;
};
