import {
  type ChartDatum,
  type IChartSeries,
  seriesColor,
} from "@shared/ui/chart";

import { createRandomWalk } from "./chart-mock-data";

const MINUTE = 60_000;

/** Чем рисуются большие данные. */
export type TBigDataKind = "line" | "area" | "bars" | "candles";

export interface IBigDataConfig {
  points: number;
  seriesCount: number;
  kind: TBigDataKind;
}

/** Разница закрытий соседних точек — тело свечи. */
const toCandles = (data: ChartDatum[]): ChartDatum[] =>
  data.map(({ x, y }, index) => {
    const close = y ?? 0;
    const open = data[index - 1]?.y ?? close;

    return {
      x,
      y,
      open,
      high: Math.max(open, close) + 0.5,
      low: Math.min(open, close) - 0.5,
    };
  });

export const createBigData = ({
  points,
  seriesCount,
  kind,
}: IBigDataConfig): IChartSeries[] => {
  const end = Date.now();

  return Array.from({ length: seriesCount }, (_, index) => {
    const data = createRandomWalk(points, MINUTE, end, index + 1);

    return {
      id: `walk-${index}`,
      label: `Серия ${index + 1}`,
      color: seriesColor(index),
      data: kind === "candles" ? toCandles(data) : data,
    };
  });
};

/** Live-тик скользящего окна: новая точка справа, самая старая — прочь. */
export const appendBigDataPoint = (series: IChartSeries[]): IChartSeries[] =>
  series.map(item => {
    const last = item.data[item.data.length - 1];
    const y = Math.max(1, (last.y ?? 0) + (Math.random() - 0.5) * 2);
    const data = item.data.slice(1);

    data.push(
      last.open === undefined
        ? { x: last.x + MINUTE, y }
        : {
            x: last.x + MINUTE,
            y,
            open: last.y ?? y,
            high: Math.max(last.y ?? y, y) + 0.5,
            low: Math.min(last.y ?? y, y) - 0.5,
          },
    );

    return { ...item, data };
  });
