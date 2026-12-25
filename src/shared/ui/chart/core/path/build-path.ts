import { Skia, SkPath } from "@shopify/react-native-skia";

import type { PointColumns } from "../data/point-columns";
import type { VisibleSlice } from "../lod/lod";
import type { LinearScale } from "../scale/linear-scale";
import { ChunkFrame, chunkMatrix, normalizeChunk } from "./path-chunk";
import { dropGaps, extendToValues, PointRun, splitRuns } from "./split-runs";
import { CurveType, traceCurve } from "./trace-curve";

/** Непрерывный отрезок линии: путь и `u` его концов. */
export interface RunPath {
  path: SkPath;
  startU: number;
  endU: number;
  /** Нижняя граница и область между границами — у стопки и диапазона. */
  range: { low: SkPath; band: SkPath } | null;
}

/** Путь участка в долях рамки — перестраивается только со сменой участка. */
export interface ChunkPath {
  frame: ChunkFrame;
  runs: RunPath[];
  /** Отрезки через разрывы; `null` — разрывов нет. */
  bridges: SkPath | null;
}

export interface ChunkPathOptions {
  curve: CurveType;
  /** Вести линию через разрывы, как будто их нет. */
  connectGaps: boolean;
}

export const emptyPath = (): SkPath => {
  "worklet";

  return Skia.PathBuilder.Make().detach();
};

/** Два пути одним. */
export const joinPaths = (first: SkPath, second: SkPath): SkPath => {
  "worklet";

  return Skia.PathBuilder.MakeFromPath(first).addPath(second).detach();
};

const buildBridges = (
  { xs, ys }: PointColumns,
  runs: PointRun[],
): SkPath | null => {
  "worklet";

  if (runs.length < 2) return null;

  const builder = Skia.PathBuilder.Make();

  for (let index = 1; index < runs.length; index++) {
    const start = runs[index - 1].to;
    const end = runs[index].from;

    builder.moveTo(xs[start], ys[start]);
    builder.lineTo(xs[end], ys[end]);
  }

  return builder.detach();
};

/** Область между границами: верх слева направо, низ — обратно. */
const buildRangePaths = (
  top: PointColumns,
  bases: Float64Array,
  curve: CurveType,
): { low: SkPath; band: SkPath } => {
  "worklet";

  const low = Skia.PathBuilder.Make();
  const band = Skia.PathBuilder.Make();

  traceCurve(low, { xs: top.xs, ys: bases }, curve);
  traceCurve(band, top, curve);
  traceCurve(
    {
      moveTo: (x, y) => band.lineTo(x, y),
      lineTo: (x, y) => band.lineTo(x, y),
      cubicTo: (c1x, c1y, c2x, c2y, x, y) =>
        band.cubicTo(c1x, c1y, c2x, c2y, x, y),
    },
    { xs: top.xs.slice().reverse(), ys: bases.slice().reverse() },
    curve,
  );
  band.close();

  return { low: low.detach(), band: band.detach() };
};

const buildRunPath = (
  { xs, ys, bases }: PointColumns,
  { from, to }: PointRun,
  curve: CurveType,
): RunPath => {
  "worklet";

  const top: PointColumns = {
    xs: xs.subarray(from, to + 1),
    ys: ys.subarray(from, to + 1),
  };
  const builder = Skia.PathBuilder.Make();

  traceCurve(builder, top, curve);

  return {
    path: builder.detach(),
    startU: xs[from],
    endU: xs[to],
    range: bases
      ? buildRangePaths(top, bases.subarray(from, to + 1), curve)
      : null,
  };
};

/** Строит путь участка в долях его рамки; разрывы делят его на отрезки. */
export const buildChunkPath = (
  columns: PointColumns,
  chunk: Pick<VisibleSlice, "from" | "to">,
  { curve, connectGaps }: ChunkPathOptions,
): ChunkPath => {
  "worklet";

  const { from, to } = extendToValues(columns.ys, chunk.from, chunk.to);
  const normalized = normalizeChunk(columns, from, to);
  const points = connectGaps ? dropGaps(normalized.points) : normalized.points;
  const runs = splitRuns(points.ys);

  return {
    frame: normalized.frame,
    runs: runs.map(run => buildRunPath(points, run, curve)),
    bridges: buildBridges(points, runs),
  };
};

/** Линия участка в пикселях — матрица на отрезок, без обхода точек. */
export const projectLine = (
  chunk: ChunkPath,
  xScale: LinearScale,
  yScale: LinearScale,
): SkPath => {
  "worklet";

  const matrix = chunkMatrix(chunk.frame, xScale, yScale);

  if (chunk.runs.length === 1) {
    return Skia.PathBuilder.MakeFromPath(chunk.runs[0].path)
      .transform(matrix)
      .detach();
  }

  const builder = Skia.PathBuilder.Make();

  for (const run of chunk.runs) builder.addPath(run.path);

  return builder.transform(matrix).detach();
};

/** Нижние границы стопки или диапазона в пикселях. */
export const projectLowLine = (
  chunk: ChunkPath,
  xScale: LinearScale,
  yScale: LinearScale,
): SkPath => {
  "worklet";

  const builder = Skia.PathBuilder.Make();

  for (const { range } of chunk.runs) {
    if (range) builder.addPath(range.low);
  }

  return builder.transform(chunkMatrix(chunk.frame, xScale, yScale)).detach();
};

/** Отрезки через разрывы в пикселях. */
export const projectBridges = (
  chunk: ChunkPath,
  xScale: LinearScale,
  yScale: LinearScale,
): SkPath => {
  "worklet";

  return chunk.bridges
    ? Skia.PathBuilder.MakeFromPath(chunk.bridges)
        .transform(chunkMatrix(chunk.frame, xScale, yScale))
        .detach()
    : emptyPath();
};

/**
 * Область участка: у стопки и диапазона — между границами, иначе каждый
 * отрезок линии замкнут на `baselineY` (px).
 */
export const projectArea = (
  chunk: ChunkPath,
  xScale: LinearScale,
  yScale: LinearScale,
  baselineY: number,
): SkPath => {
  "worklet";

  const matrix = chunkMatrix(chunk.frame, xScale, yScale);
  const closeRun = (run: RunPath) => {
    if (run.range) {
      return Skia.PathBuilder.MakeFromPath(run.range.band)
        .transform(matrix)
        .detach();
    }

    return Skia.PathBuilder.MakeFromPath(run.path)
      .transform(matrix)
      .lineTo(matrix[2] + matrix[0] * run.endU, baselineY)
      .lineTo(matrix[2] + matrix[0] * run.startU, baselineY)
      .close()
      .detach();
  };

  if (chunk.runs.length === 1) {
    return closeRun(chunk.runs[0]);
  }

  const builder = Skia.PathBuilder.Make();

  for (const run of chunk.runs) builder.addPath(closeRun(run));

  return builder.detach();
};
