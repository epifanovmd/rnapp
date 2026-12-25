import type { BandFrame } from "../../core/bands/band-frame";
import { nearestIndexX } from "../../core/lod/lod";
import { LinearScale, scaleToDomain } from "../../core/scale/linear-scale";
import { barRect } from "./bar-layout";
import type { BarLevel } from "./bar-levels";

export interface BarHitInput {
  level: BarLevel;
  frame: BandFrame;
  xScale: LinearScale;
  yScale: LinearScale;
  baselineY: number;
}

/** Запас по ширине: столбец у́же пальца, px. */
const HIT_SLOP = 2;

/**
 * Первая исходная точка столбца под касанием; -1 — мимо. В стопке важна и
 * высота, иначе достаточно попасть по ширине.
 */
export const findBarAt = (
  { level, frame, xScale, yScale, baselineY }: BarHitInput,
  x: number,
  y: number,
): number => {
  "worklet";

  // Столбцы одной точки X сдвинуты от её центра — ищется центр, а не касание.
  const center = x - frame.offset - frame.width / 2;
  const index = nearestIndexX(level.xs, scaleToDomain(xScale, center));
  const rect =
    index < 0 ? null : barRect(level, index, frame, xScale, yScale, baselineY);

  if (!rect || x < rect.x - HIT_SLOP || x > rect.x + rect.width + HIT_SLOP) {
    return -1;
  }
  if (level.bases && (y < rect.y || y > rect.y + rect.height)) {
    return -1;
  }

  return index * Math.pow(2, frame.level);
};
