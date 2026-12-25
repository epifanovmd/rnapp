import { buildGroupLodLevels, buildLodLevels, LodLevels } from "../lod/lod";
import type { ChartDatum, ChartYAxisId, IChartSeries } from "../types";
import {
  columnsExtent,
  mergeExtents,
  packPoints,
  PointExtent,
} from "./point-columns";
import { sameXs, stackColumns, stackEnvelope, StackMode } from "./stack-series";

/** Ось Y серии. */
export const resolveYAxis = (
  series: Pick<IChartSeries, "yAxis">,
): ChartYAxisId => series.yAxis ?? "left";

/** Данные серии для UI-потока: уровни детализации, `levels[0]` — исходные точки. */
export interface SeriesColumns {
  id: string;
  yAxis: ChartYAxisId;
  levels: LodLevels;
}

/** Серии графика, готовые к передаче на UI-поток. */
export interface PackedSeries {
  columns: SeriesColumns[];
  extent: PointExtent;
  /** Экстент серий каждой оси Y. */
  axisExtents: Record<ChartYAxisId, PointExtent>;
}

interface PackedData {
  levels: LodLevels;
  extent: PointExtent;
}

/** По ссылке на `data`: график и навигатор делят одни уровни, смена цвета их не пересобирает. */
const packedByData = new WeakMap<ChartDatum[], PackedData>();

const packData = (data: ChartDatum[]): PackedData => {
  const cached = packedByData.get(data);

  if (cached) {
    return cached;
  }

  const { columns, extent } = packPoints(data);
  const packed = { levels: buildLodLevels(columns), extent };

  packedByData.set(data, packed);

  return packed;
};

/** Серии одного `stack` — уровни по вершинам стопки вместо исходных значений. */
const packStacks = (
  series: IChartSeries[],
  packed: PackedData[],
  mode: StackMode,
): PackedData[] => {
  const result = [...packed];
  const stacks = new Set(series.flatMap(item => item.stack ?? []));

  for (const stack of stacks) {
    const members = series.flatMap((item, index) =>
      item.stack === stack ? [index] : [],
    );
    const stacked = stackColumns(
      members.map(index => packed[index].levels[0]),
      mode,
    );

    const { lows, highs } = stackEnvelope(stacked);
    const levels = stacked.every(item => sameXs(item.xs, stacked[0].xs))
      ? buildGroupLodLevels(stacked, lows, highs)
      : stacked.map(buildLodLevels);

    stacked.forEach((columns, order) => {
      result[members[order]] = {
        levels: levels[order],
        extent: columnsExtent(columns),
      };
    });
  }

  return result;
};

const packedBySeries = new WeakMap<
  IChartSeries[],
  Partial<Record<StackMode, PackedSeries>>
>();

const createPackedSeries = (
  series: IChartSeries[],
  mode: StackMode,
): PackedSeries => {
  const packed = packStacks(
    series,
    series.map(item => packData(item.data)),
    mode,
  );
  const axisExtent = (axis: ChartYAxisId) =>
    mergeExtents(
      packed
        .filter((_, index) => resolveYAxis(series[index]) === axis)
        .map(item => item.extent),
    );

  return {
    columns: series.map((item, index) => ({
      id: item.id,
      yAxis: resolveYAxis(item),
      levels: packed[index].levels,
    })),
    extent: mergeExtents(packed.map(item => item.extent)),
    axisExtents: { left: axisExtent("left"), right: axisExtent("right") },
  };
};

/** Упаковать серии; повторный вызов с теми же сериями или `data` — из кэша. */
export const packSeries = (
  series: IChartSeries[],
  mode: StackMode = "normal",
): PackedSeries => {
  const cache = packedBySeries.get(series) ?? {};
  const packed = cache[mode] ?? createPackedSeries(series, mode);

  packedBySeries.set(series, { ...cache, [mode]: packed });

  return packed;
};
