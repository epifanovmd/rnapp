import {
  AreaLayer,
  AxisLayerX,
  AxisLayerY,
  BarLayer,
  CandleLayer,
  Chart,
  ChartNavigator,
  ChartRangePresets,
  CrosshairLayer,
  formatTimeTick,
  GridLayer,
  IChartSeries,
  LineLayer,
  TooltipLayer,
  useChartViewport,
} from "@shared/ui/chart";
import React, { FC, useEffect, useRef } from "react";
import { scheduleOnRN, scheduleOnUI } from "react-native-worklets";

import type { TBigDataKind } from "./big-data-series";
import { MINUTE_PRESETS } from "./chart-demo-format";

const DAY = 86_400_000;
const PADDING = { left: 48, bottom: 32, top: 16 };

/** Два кадра UI-потока: первый исполняет расчёты, ко второму они отрисованы. */
const afterUiFrames = (done: () => void) => {
  "worklet";

  requestAnimationFrame(() => {
    requestAnimationFrame(() => scheduleOnRN(done));
  });
};

interface IBigDataChartProps {
  series: IChartSeries[];
  kind: TBigDataKind;
  /** Когда начато построение, `performance.now()`. */
  startedAt: number;
  /** Данные на экране: сколько прошло, мс. */
  onDrawn: (duration: number) => void;
}

/** График больших данных со временем построения. */
export const BigDataChart: FC<IBigDataChartProps> = ({
  series,
  kind,
  startedAt,
  onDrawn,
}) => {
  const viewport = useChartViewport({ initialSpan: DAY });
  const onDrawnRef = useRef(onDrawn);

  useEffect(() => {
    onDrawnRef.current = onDrawn;
  }, [onDrawn]);

  useEffect(() => {
    scheduleOnUI(afterUiFrames, () =>
      onDrawnRef.current(Math.round(performance.now() - startedAt)),
    );
  }, [series, startedAt]);

  return (
    <>
      <ChartRangePresets viewport={viewport} presets={MINUTE_PRESETS} />
      <Chart
        series={series}
        viewport={viewport}
        zoom
        height={240}
        yPaddingRatio={0.1}
        padding={PADDING}
      >
        <GridLayer xTicks={"time"} />
        {kind === "area" && <AreaLayer curve={"smooth"} opacity={0.12} />}
        {(kind === "line" || kind === "area") && (
          <LineLayer
            curve={kind === "area" ? "smooth" : "linear"}
            strokeWidth={1.5}
          />
        )}
        {kind === "bars" && <BarLayer />}
        {kind === "candles" && <CandleLayer />}
        <AxisLayerY tickCount={4} />
        <AxisLayerX tickCount={4} ticks={"time"} />
        <CrosshairLayer showXLabel xLabelFormatter={formatTimeTick} />
        <TooltipLayer
          formatRow={({ series: { label }, datum }) =>
            `${label}: ${datum.y.toFixed(2)}`
          }
        />
      </Chart>
      <ChartNavigator
        series={series}
        viewport={viewport}
        paddingLeft={PADDING.left}
      />
    </>
  );
};
