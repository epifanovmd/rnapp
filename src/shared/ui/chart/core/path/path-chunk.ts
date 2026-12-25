import type { PointColumns } from "../data/point-columns";
import type { VisibleSlice } from "../lod/lod";
import type { LinearScale } from "../scale/linear-scale";

/** Рамка участка в домене: `u = (x - x0) / width`, `v = (y - y0) / height`. */
export interface ChunkFrame {
  x0: number;
  y0: number;
  width: number;
  height: number;
}

/** Меньше этого шаг границ участка не дробится, точек. */
const MIN_CHUNK_STEP = 32;

/**
 * Участок уровня с запасом вокруг видимого среза. Границы кратны шагу,
 * поэтому при прокрутке и зуме участок меняется изредка, а не каждый кадр.
 */
export const resolvePathChunk = (
  slice: VisibleSlice,
  pointCount: number,
): VisibleSlice => {
  "worklet";

  const visible = slice.to - slice.from + 1;
  const step = Math.max(
    Math.pow(2, Math.ceil(Math.log2(visible))) / 2,
    MIN_CHUNK_STEP,
  );

  return {
    level: slice.level,
    from: Math.floor(slice.from / step) * step,
    to: Math.min(Math.ceil((slice.to + 1) / step) * step, pointCount - 1),
  };
};

/** Участок строкой: shared value с тем же примитивом не будит зависимые. */
export const encodePathChunk = (chunk: VisibleSlice): string => {
  "worklet";

  return `${chunk.level}:${chunk.from}:${chunk.to}`;
};

/** Обратно к `encodePathChunk`; пустая строка — участка нет. */
export const decodePathChunk = (key: string): VisibleSlice | null => {
  "worklet";

  if (key === "") {
    return null;
  }

  const [level, from, to] = key.split(":").map(part => Number(part));

  return { level, from, to };
};

/**
 * Точки участка в долях его рамки (0…1). Доменные X (мс) не помещаются в
 * 32-битные координаты Skia, а доли — помещаются; экранное положение задаёт
 * матрица, без обхода точек.
 */
export const normalizeChunk = (
  { xs, ys, bases }: PointColumns,
  from: number,
  to: number,
): { points: PointColumns; frame: ChunkFrame } => {
  "worklet";

  const count = to - from + 1;
  const us = new Float64Array(count);
  const vs = new Float64Array(count);
  const lows = bases && new Float64Array(count);
  let min = Infinity;
  let max = -Infinity;

  for (let index = from; index <= to; index++) {
    const y = ys[index];

    if (y < min) min = y;
    if (y > max) max = y;
    if (bases) {
      if (bases[index] < min) min = bases[index];
      if (bases[index] > max) max = bases[index];
    }
  }

  const x0 = xs[from];
  // Участок целиком из разрыва — точек со значением нет.
  const y0 = min <= max ? min : 0;
  const width = xs[to] - x0 || 1;
  const height = max > min ? max - min : 1;

  for (let index = 0; index < count; index++) {
    us[index] = (xs[from + index] - x0) / width;
    vs[index] = (ys[from + index] - y0) / height;
    if (bases && lows) lows[index] = (bases[from + index] - y0) / height;
  }

  return {
    points: { xs: us, ys: vs, bases: lows },
    frame: { x0, y0, width, height },
  };
};

/** Доли рамки → пиксели: матрица 3×3 построчно. */
export const chunkMatrix = (
  frame: ChunkFrame,
  xScale: LinearScale,
  yScale: LinearScale,
): number[] => {
  "worklet";

  const kx = (xScale.r1 - xScale.r0) / (xScale.d1 - xScale.d0 || 1);
  const ky = (yScale.r1 - yScale.r0) / (yScale.d1 - yScale.d0 || 1);

  return [
    frame.width * kx,
    0,
    xScale.r0 + (frame.x0 - xScale.d0) * kx,
    0,
    frame.height * ky,
    yScale.r0 + (frame.y0 - yScale.d0) * ky,
    0,
    0,
    1,
  ];
};
