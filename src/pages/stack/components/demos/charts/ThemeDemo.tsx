import { Chip, Col } from "@shared/ui";
import {
  AreaLayer,
  AxisLayerX,
  AxisLayerY,
  Chart,
  ChartTheme,
  CrosshairLayer,
  CurrentValueLineLayer,
  formatTimeTick,
  GridLayer,
  LineLayer,
  TooltipLayer,
} from "@shared/ui/chart";
import React, { FC, memo, useMemo, useState } from "react";

import { createSensorSeries } from "./chart-mock-data";

const BRAND_THEME: Partial<ChartTheme> = {
  gridColor: "#5B21B6",
  axisColor: "#8B5CF6",
  labelColor: "#8B5CF6",
  crosshairColor: "#EC4899",
  tooltipBackground: "#4C1D95",
  accentColor: "#EC4899",
  fontFamily: "Menlo",
  fontSize: 10,
};

/** Без единого цвета в слоях: оформление — из темы приложения или своё. */
export const ThemeDemo: FC = memo(() => {
  const [isBrand, setIsBrand] = useState(false);
  const series = useMemo(() => [createSensorSeries("#8B5CF6")], []);

  return (
    <Col gap={12} alignItems={"stretch"}>
      <Col alignItems={"flex-start"}>
        <Chip
          text={"Своя тема"}
          isActive={isBrand}
          onPress={() => setIsBrand(previous => !previous)}
        />
      </Col>
      <Chart
        series={series}
        theme={isBrand ? BRAND_THEME : undefined}
        zoom
        height={220}
        yPaddingRatio={0.15}
        padding={{ left: 44, right: 48, bottom: 32, top: 16 }}
      >
        <GridLayer xTicks={"time"} />
        <AreaLayer curve={"smooth"} connectGaps />
        <LineLayer curve={"smooth"} connectGaps />
        <AxisLayerY tickCount={4} />
        <AxisLayerX tickCount={12} ticks={"time"} />
        <CurrentValueLineLayer />
        <CrosshairLayer showXLabel xLabelFormatter={formatTimeTick} />
        <TooltipLayer formatRow={({ datum }) => `${datum.y} °C`} />
      </Chart>
    </Col>
  );
});
