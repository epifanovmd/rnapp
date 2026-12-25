import type { IChartSeries } from "../../core/types";

/** Место серии среди столбцов одной точки X. */
export interface BarSlot {
  series: IChartSeries;
  groupIndex: number;
  /** Последняя в своей стопке — скругляется дальний край. */
  isOuter: boolean;
}

export interface BarGroups {
  slots: BarSlot[];
  groupCount: number;
}

/** Серии без стопки стоят рядом, серии одной стопки — друг на друге. */
export const resolveBarGroups = (series: IChartSeries[]): BarGroups => {
  const keys = series.map(item =>
    item.stack === undefined ? `series:${item.id}` : `stack:${item.stack}`,
  );
  const groups = [...new Set(keys)];

  return {
    slots: series.map((item, index) => ({
      series: item,
      groupIndex: groups.indexOf(keys[index]),
      isOuter: keys.lastIndexOf(keys[index]) === index,
    })),
    groupCount: groups.length,
  };
};
