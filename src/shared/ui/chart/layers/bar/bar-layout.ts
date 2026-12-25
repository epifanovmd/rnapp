import { lowerBoundX, upperBoundX } from "../../core/lod/lod";
import { LinearScale, scaleToRange } from "../../core/scale/linear-scale";
import type { BarLevel } from "./bar-levels";

export interface BarSizing {
  /** Фиксированная ширина, px; без неё — по шагу точек. */
  barWidth?: number;
  /** Уже этого столбцы не бывают: при отдалении соседние сливаются, px. */
  minBarWidth: number;
  /** Шире этого столбцы не бывают, px. */
  maxBarWidth: number;
  /** Просвет между точками X — доля шага. */
  gap: number;
  /** Просвет между столбцами одной точки X, px. */
  groupGap: number;
}

/** Место столбцов серии на экране для текущего окна. */
export interface BarFrame {
  level: number;
  /** Видимые столбцы уровня, индексы включительно. */
  from: number;
  to: number;
  /** Сдвиг левого края от центра точки X и ширина, px. */
  offset: number;
  width: number;
  /** Место на одну точку X, px. */
  band: number;
}

export interface BarRect {
  x: number;
  y: number;
  width: number;
  height: number;
  /** Дальний от базовой линии край — сверху. */
  up: boolean;
}

/**
 * Уровень, видимые столбцы и их ширина. `groupIndex` — место серии среди
 * `groupCount` столбцов одной точки X; серии одной стопки делят место.
 */
export const resolveBarFrame = (
  levels: BarLevel[],
  xScale: LinearScale,
  interval: number,
  groupIndex: number,
  groupCount: number,
  { barWidth, minBarWidth, maxBarWidth, gap, groupGap }: BarSizing,
): BarFrame | null => {
  "worklet";

  const span = xScale.d1 - xScale.d0;
  const pixelsPerUnit = Math.abs(xScale.r1 - xScale.r0) / (span || 1);
  const gaps = (groupCount - 1) * groupGap;
  // Одна точка — шага нет: место под столбцы — вся ширина.
  const step = interval > 0 ? interval : span;
  const baseBand = step * pixelsPerUnit;
  const minBand = (minBarWidth * groupCount + gaps) / Math.max(1 - gap, 0.1);
  const level = Math.min(
    Math.max(Math.ceil(Math.log2(minBand / baseBand)), 0),
    levels.length - 1,
  );
  const { xs } = levels[level];

  if (xs.length === 0 || !(baseBand > 0)) {
    return null;
  }

  const band = baseBand * Math.pow(2, level);
  const available = (band * (1 - gap) - gaps) / groupCount;
  const width =
    barWidth ?? Math.min(Math.max(available, minBarWidth), maxBarWidth);
  const total = width * groupCount + gaps;
  const margin = (Math.max(band, total) / 2 + 1) / pixelsPerUnit;
  const from = lowerBoundX(xs, xScale.d0 - margin);
  const to = upperBoundX(xs, xScale.d1 + margin);

  return {
    level,
    from,
    to,
    offset: groupIndex * (width + groupGap) - total / 2,
    width,
    band,
  };
};

/** Прямоугольник столбца; `null` — нет данных или нулевая высота. */
export const barRect = (
  level: BarLevel,
  index: number,
  frame: BarFrame,
  xScale: LinearScale,
  yScale: LinearScale,
  baselineY: number,
): BarRect | null => {
  "worklet";

  const value = level.ys[index];

  if (value === undefined || Number.isNaN(value)) {
    return null;
  }

  const low = Math.min(yScale.r0, yScale.r1);
  const high = Math.max(yScale.r0, yScale.r1);
  const start = level.bases
    ? Math.min(Math.max(scaleToRange(yScale, level.bases[index]), low), high)
    : baselineY;
  const end = scaleToRange(yScale, value);

  if (Math.abs(end - start) < 0.01) {
    return null;
  }

  return {
    x: scaleToRange(xScale, level.xs[index]) + frame.offset,
    y: Math.min(start, end),
    width: frame.width,
    height: Math.abs(end - start),
    up: end < start,
  };
};
