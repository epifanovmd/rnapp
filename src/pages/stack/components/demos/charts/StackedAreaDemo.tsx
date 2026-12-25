import { useTheme } from "@shared/lib/theme";
import { Chip, Col, Row } from "@shared/ui";
import {
  AreaLayer,
  AxisLayerX,
  AxisLayerY,
  Chart,
  ChartLegend,
  CrosshairLayer,
  GridLayer,
  LineLayer,
  TooltipLayer,
  useChartSeriesToggle,
} from "@shared/ui/chart";
import React, { FC, memo, useState } from "react";

import { ORDER_SERIES } from "./chart-mock-data";

const STACKED_SERIES = ORDER_SERIES.map(item => ({ ...item, stack: "orders" }));

/** Те же заказы областями: вклад каналов в сумму или доли. */
export const StackedAreaDemo: FC = memo(() => {
  const { colors } = useTheme();
  const [isPercent, setIsPercent] = useState(false);
  const { visibleSeries, legendProps } = useChartSeriesToggle(STACKED_SERIES);

  return (
    <Col gap={12}>
      <Row gap={12} alignItems={"center"}>
        <Chip
          text={"Доли"}
          isActive={isPercent}
          onPress={() => setIsPercent(previous => !previous)}
        />
        <ChartLegend {...legendProps} />
      </Row>
      <Chart
        series={visibleSeries}
        stackMode={isPercent ? "percent" : "normal"}
        zoom
        height={220}
        padding={{ left: 44, bottom: 32, top: 16 }}
      >
        <GridLayer color={colors.slate200} xTicks={"time"} />
        <AreaLayer curve={"smooth"} gradient={false} opacity={0.35} />
        <LineLayer curve={"smooth"} strokeWidth={1.5} />
        <AxisLayerY
          tickCount={5}
          color={colors.slate400}
          labelColor={colors.textTertiary}
          formatLabel={value => (isPercent ? `${value}%` : `${value}`)}
        />
        <AxisLayerX
          tickCount={4}
          ticks={"time"}
          color={colors.slate400}
          labelColor={colors.textTertiary}
        />
        <CrosshairLayer color={colors.slate400} showHorizontalLines={false} />
        <TooltipLayer
          formatRow={({ series, datum }) => `${series.label}: ${datum.y}`}
        />
      </Chart>
    </Col>
  );
});
