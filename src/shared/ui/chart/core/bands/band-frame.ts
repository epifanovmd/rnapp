import { lowerBoundX, upperBoundX } from "../lod/lod";
import type { LinearScale } from "../scale/linear-scale";

/** Ширина столбцов и свечей. */
export interface BandSizing {
  /** Фиксированная ширина, px; без неё — по шагу точек. */
  fixedWidth?: number;
  /** Уже этого элементы не бывают: при отдалении соседние сливаются, px. */
  minWidth: number;
  /** Шире этого элементы не бывают, px. */
  maxWidth: number;
  /** Просвет между точками X — доля шага. */
  gap: number;
  /** Просвет между столбцами одной точки X, px. */
  groupGap: number;
}

/** Место столбцов или свечей серии на экране для текущего окна. */
export interface BandFrame {
  level: number;
  /** Видимые элементы уровня, индексы включительно. */
  from: number;
  to: number;
  /** Сдвиг левого края от центра точки X и ширина, px. */
  offset: number;
  width: number;
  /** Место на одну точку X, px. */
  band: number;
}

/**
 * Уровень, видимые столбцы и их ширина. `groupIndex` — место серии среди
 * `groupCount` столбцов одной точки X; серии одной стопки делят место.
 */
export const resolveBandFrame = (
  levels: { xs: Float64Array }[],
  xScale: LinearScale,
  interval: number,
  groupIndex: number,
  groupCount: number,
  { fixedWidth, minWidth, maxWidth, gap, groupGap }: BandSizing,
): BandFrame | null => {
  "worklet";

  const span = xScale.d1 - xScale.d0;
  const pixelsPerUnit = Math.abs(xScale.r1 - xScale.r0) / (span || 1);
  const gaps = (groupCount - 1) * groupGap;
  // Одна точка — шага нет: место под столбцы — вся ширина.
  const step = interval > 0 ? interval : span;
  const baseBand = step * pixelsPerUnit;
  const minBand = (minWidth * groupCount + gaps) / Math.max(1 - gap, 0.1);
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
  const width = fixedWidth ?? Math.min(Math.max(available, minWidth), maxWidth);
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
