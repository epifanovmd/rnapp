import type { DerivedValue } from "react-native-reanimated";

import { resolveYAxis } from "../data/series-columns";
import type { LinearScale } from "../scale/linear-scale";
import { useChartGeometry } from "./chart-geometry-context";
import { useChartSeries } from "./chart-series-context";

/** Шкала Y серии — по её оси; без серии с таким id — левая. */
export const useSeriesYScale = (
  seriesId?: string,
): DerivedValue<LinearScale> => {
  const { series } = useChartSeries();
  const { yScales } = useChartGeometry();
  const target = series.find(item => item.id === seriesId) ?? series[0];

  return yScales[target ? resolveYAxis(target) : "left"];
};
