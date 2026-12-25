import type { BandFrame } from "../../core/bands/band-frame";
import { LinearScale, scaleToRange } from "../../core/scale/linear-scale";
import type { BarLevel } from "./bar-levels";

export interface BarRect {
  x: number;
  y: number;
  width: number;
  height: number;
  /** Дальний от базовой линии край — сверху. */
  up: boolean;
}

/** Прямоугольник столбца; `null` — нет данных или нулевая высота. */
export const barRect = (
  level: BarLevel,
  index: number,
  frame: BandFrame,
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
