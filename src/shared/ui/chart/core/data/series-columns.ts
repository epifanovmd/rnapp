import { buildLodLevels, LodLevels } from "../lod/lod";
import type { ChartDatum, ChartYAxisId, IChartSeries } from "../types";
import { mergeExtents, packPoints, PointExtent } from "./point-columns";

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

/** Упаковать серии; повторный вызов с теми же `data` — из кэша. */
export const packSeries = (series: IChartSeries[]): PackedSeries => {
  const packed = series.map(item => packData(item.data));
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
