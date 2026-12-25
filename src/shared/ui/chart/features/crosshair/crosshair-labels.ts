import type { ChipLabel, IChartSeries, SkFont } from "../../core";
import { hasValue } from "../../core/data/point-value";
import { EMPTY_CHIP, measureChip } from "../../core/utils/chip-label";

/** Подписи перекрестия: X — по первой серии, Y — по каждой. */
export interface CrosshairLabels {
  x: ChipLabel;
  y: ChipLabel[];
}

export const EMPTY_CROSSHAIR_LABELS: CrosshairLabels = {
  x: EMPTY_CHIP,
  y: [],
};

export interface CrosshairLabelOptions {
  font: Pick<SkFont, "measureText">;
  /** Не задан — подпись X не строится. */
  formatX?: (value: number) => string;
  /** Не задан — подписи Y не строятся. */
  formatY?: (value: number, series: IChartSeries) => string;
}

/** Подписи активных точек; `indices` выровнены по сериям, -1 — точки нет. */
export const buildCrosshairLabels = (
  series: IChartSeries[],
  indices: number[],
  { font, formatX, formatY }: CrosshairLabelOptions,
): CrosshairLabels => {
  const active = series[0]?.data[indices[0] ?? -1];

  return {
    x: formatX && active ? measureChip(font, formatX(active.x)) : EMPTY_CHIP,
    y: formatY
      ? series.map((item, index) => {
          const datum = item.data[indices[index] ?? -1];

          return hasValue(datum)
            ? measureChip(font, formatY(datum.y, item))
            : EMPTY_CHIP;
        })
      : [],
  };
};
