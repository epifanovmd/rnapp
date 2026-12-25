import { useTheme } from "@shared/lib/theme";
import { Chip, Col, Row } from "@shared/ui";
import {
  AreaLayer,
  AxisLayerX,
  AxisLayerY,
  Chart,
  ChartLegend,
  ChartNavigator,
  ChartRightAxisOptions,
  CrosshairLayer,
  GridLayer,
  LineLayer,
  TooltipLayer,
  useChartViewport,
} from "@shared/ui/chart";
import React, { FC, memo, useMemo, useState } from "react";

import { createDualAxisSeries } from "./chart-mock-data";

const DAY = 86_400_000;
const PADDING = { left: 48, right: 44, bottom: 32, top: 16 };

/** Выручка по левой оси, конверсия — по правой: масштабы отличаются в сотни раз. */
export const DualAxisDemo: FC = memo(() => {
  const { colors } = useTheme();
  const [alignTicks, setAlignTicks] = useState(true);
  const rightAxis = useMemo<ChartRightAxisOptions>(
    () => ({ beginAtZero: false, paddingRatio: 0.1, alignTicks }),
    [alignTicks],
  );
  const viewport = useChartViewport({ initialSpan: 45 * DAY });
  const series = useMemo(
    () => createDualAxisSeries(colors.blue500, colors.orange500),
    [colors.blue500, colors.orange500],
  );

  return (
    <Col gap={12}>
      <Row gap={12} alignItems={"center"}>
        <Chip
          text={"Общая сетка"}
          isActive={alignTicks}
          onPress={() => setAlignTicks(previous => !previous)}
        />
        <ChartLegend series={series} />
      </Row>
      <Chart
        series={series}
        viewport={viewport}
        zoom
        height={240}
        beginAtZero
        rightAxis={rightAxis}
        padding={PADDING}
      >
        <GridLayer color={colors.slate200} xTicks={"time"} />
        <AreaLayer seriesId={"revenue"} opacity={0.15} curve={"smooth"} />
        <LineLayer curve={"smooth"} strokeWidth={2} />
        <AxisLayerY
          tickCount={5}
          color={colors.slate400}
          labelColor={colors.blue500}
        />
        <AxisLayerY
          yAxis={"right"}
          tickCount={5}
          color={colors.slate400}
          labelColor={colors.orange500}
          formatLabel={value => `${value}%`}
        />
        <AxisLayerX
          tickCount={4}
          ticks={"time"}
          color={colors.slate400}
          labelColor={colors.textTertiary}
        />
        <CrosshairLayer
          color={colors.slate400}
          showYLabels
          yLabelFormatter={(value, item) =>
            item.yAxis === "right" ? `${value}%` : String(value)
          }
        />
        <TooltipLayer
          formatRow={({ series: { label, yAxis }, datum }) =>
            `${label}: ${datum.y}${yAxis === "right" ? "%" : " тыс. ₽"}`
          }
        />
      </Chart>
      <ChartNavigator
        series={series}
        viewport={viewport}
        paddingLeft={PADDING.left}
        paddingRight={PADDING.right}
        windowColor={colors.blue500}
      />
    </Col>
  );
});
