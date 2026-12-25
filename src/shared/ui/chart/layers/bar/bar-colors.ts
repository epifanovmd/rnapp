import { hasValue } from "../../core/data/point-value";
import type { ChartPoint, IChartSeries } from "../../core/types";

/** Цвет столбца; `undefined` — цвет серии. */
export type BarColorResolver = (
  point: ChartPoint,
  series: IChartSeries,
) => string | undefined;

/** Палитра серии: на каждый цвет — один путь, а не по пути на столбец. */
export interface BarPalette {
  colors: string[];
  /** Номер цвета каждой точки; не задан — цвет один. */
  indexes?: Uint8Array;
}

/** Больше цветов в одной серии не бывает — остальное цветом серии. */
const MAX_COLORS = 32;

export const resolveBarPalette = (
  series: IChartSeries,
  getColor?: BarColorResolver,
  negativeColor?: string,
): BarPalette => {
  const colors = [series.color];

  if (!getColor && !negativeColor) {
    return { colors };
  }

  const indexes = new Uint8Array(series.data.length);

  series.data.forEach((datum, index) => {
    if (!hasValue(datum)) return;

    const color =
      getColor?.(datum, series) ?? (datum.y < 0 ? negativeColor : undefined);

    if (color === undefined) return;

    const known = colors.indexOf(color);

    if (known >= 0) {
      indexes[index] = known;
    } else if (colors.length < MAX_COLORS) {
      indexes[index] = colors.push(color) - 1;
    }
  });

  return colors.length > 1 ? { colors, indexes } : { colors };
};
