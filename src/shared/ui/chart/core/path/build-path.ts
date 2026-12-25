import { Skia, SkPath } from "@shopify/react-native-skia";

import type { PointColumns } from "../data/point-columns";
import type { LinearScale } from "../scale/linear-scale";
import { ChunkFrame, chunkMatrix, normalizeChunk } from "./path-chunk";
import { CurveType, traceCurve } from "./trace-curve";

/** Путь участка в долях рамки — перестраивается только со сменой участка. */
export interface ChunkPath {
  path: SkPath;
  frame: ChunkFrame;
}

export const emptyPath = (): SkPath => {
  "worklet";

  return Skia.PathBuilder.Make().detach();
};

/** Строит путь участка `[from, to]` в долях его рамки. */
export const buildChunkPath = (
  columns: PointColumns,
  from: number,
  to: number,
  curve: CurveType,
): ChunkPath => {
  "worklet";

  const { points, frame } = normalizeChunk(columns, from, to);
  const builder = Skia.PathBuilder.Make();

  traceCurve(builder, points, curve);

  return { path: builder.detach(), frame };
};

/** Линия участка в пикселях — одна матрица, без обхода точек. */
export const projectLine = (
  chunk: ChunkPath,
  xScale: LinearScale,
  yScale: LinearScale,
): SkPath => {
  "worklet";

  return Skia.PathBuilder.MakeFromPath(chunk.path)
    .transform(chunkMatrix(chunk.frame, xScale, yScale))
    .detach();
};

/** Область под линией участка, замкнутая на `baselineY` (px). */
export const projectArea = (
  chunk: ChunkPath,
  xScale: LinearScale,
  yScale: LinearScale,
  baselineY: number,
): SkPath => {
  "worklet";

  const matrix = chunkMatrix(chunk.frame, xScale, yScale);
  const firstX = matrix[2];
  const lastX = firstX + matrix[0] * chunk.frame.lastU;

  return Skia.PathBuilder.MakeFromPath(chunk.path)
    .transform(matrix)
    .lineTo(lastX, baselineY)
    .lineTo(firstX, baselineY)
    .close()
    .detach();
};
