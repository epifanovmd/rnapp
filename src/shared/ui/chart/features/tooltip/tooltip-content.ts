import type { IChartSeries, SkFont } from "../../core";
import type { ActiveTooltipPoint } from "./types";

export interface TooltipContentRow {
  text: string;
  color: string;
}

/** Строки тултипа и ширина самой длинной — одним shared value. */
export interface TooltipContent {
  rows: TooltipContentRow[];
  textWidth: number;
}

export const EMPTY_TOOLTIP: TooltipContent = { rows: [], textWidth: 0 };

const collectPoints = (
  series: IChartSeries[],
  index: number,
  touch: ActiveTooltipPoint["touch"],
): ActiveTooltipPoint[] =>
  index < 0
    ? []
    : series
        .filter(item => item.data[index] !== undefined)
        .map(item => ({
          series: item,
          datum: item.data[index],
          color: item.color,
          touch,
        }));

export interface TooltipContentOptions {
  font: Pick<SkFont, "measureText">;
  formatRow: (point: ActiveTooltipPoint) => string;
}

/** Строки активных точек обоих касаний, слева направо по индексу. */
export const buildTooltipContent = (
  series: IChartSeries[],
  primaryIndex: number,
  secondaryIndex: number,
  { font, formatRow }: TooltipContentOptions,
): TooltipContent => {
  const primary = collectPoints(series, primaryIndex, "primary");
  const secondary = collectPoints(series, secondaryIndex, "secondary");
  const points =
    secondaryIndex >= 0 && secondaryIndex < primaryIndex
      ? [...secondary, ...primary]
      : [...primary, ...secondary];
  const rows = points.map(point => ({
    text: formatRow(point),
    color: point.color,
  }));

  return {
    rows,
    textWidth: rows.reduce(
      (max, row) => Math.max(max, font.measureText(row.text).width),
      0,
    ),
  };
};
