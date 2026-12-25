import type { IChartSeries, SkFont } from "../../core";
import { hasValue } from "../../core/data/point-value";
import type { ActiveTooltipPoint } from "./types";

export interface TooltipContentRow {
  text: string;
  color: string;
}

/** Содержимое тултипа и ширины текстов — одним shared value. */
export interface TooltipContent {
  /** Пусто — без заголовка. */
  title: string;
  titleWidth: number;
  rows: TooltipContentRow[];
  textWidth: number;
}

export const EMPTY_TOOLTIP: TooltipContent = {
  title: "",
  titleWidth: 0,
  rows: [],
  textWidth: 0,
};

const collectPoints = (
  series: IChartSeries[],
  index: number,
  touch: ActiveTooltipPoint["touch"],
): ActiveTooltipPoint[] =>
  index < 0
    ? []
    : series.flatMap(item => {
        const datum = item.data[index];

        return hasValue(datum)
          ? [{ series: item, datum, color: item.color, touch }]
          : [];
      });

export interface TooltipContentOptions {
  font: Pick<SkFont, "measureText">;
  formatRow: (point: ActiveTooltipPoint) => string;
  titleFont?: Pick<SkFont, "measureText">;
  formatTitle?: (points: ActiveTooltipPoint[]) => string;
  sortPoints?: (a: ActiveTooltipPoint, b: ActiveTooltipPoint) => number;
}

/**
 * Строки активных точек обоих касаний — слева направо по индексу или в
 * порядке `sortPoints` — и заголовок.
 */
export const buildTooltipContent = (
  series: IChartSeries[],
  primaryIndex: number,
  secondaryIndex: number,
  {
    font,
    formatRow,
    titleFont = font,
    formatTitle,
    sortPoints,
  }: TooltipContentOptions,
): TooltipContent => {
  const primary = collectPoints(series, primaryIndex, "primary");
  const secondary = collectPoints(series, secondaryIndex, "secondary");
  const ordered =
    secondaryIndex >= 0 && secondaryIndex < primaryIndex
      ? [...secondary, ...primary]
      : [...primary, ...secondary];
  const points = sortPoints ? [...ordered].sort(sortPoints) : ordered;
  const title = formatTitle && points.length > 0 ? formatTitle(points) : "";
  const rows = points.map(point => ({
    text: formatRow(point),
    color: point.color,
  }));

  return {
    title,
    titleWidth: title ? titleFont.measureText(title).width : 0,
    rows,
    textWidth: rows.reduce(
      (max, row) => Math.max(max, font.measureText(row.text).width),
      0,
    ),
  };
};
