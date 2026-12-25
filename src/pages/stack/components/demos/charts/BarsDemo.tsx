import { useTheme } from "@shared/lib/theme";
import { Chip, Col, Row, Text } from "@shared/ui";
import {
  AxisLayerX,
  AxisLayerY,
  BarLayer,
  BarPressEvent,
  Chart,
  ChartLegend,
  ChartNavigator,
  CrosshairLayer,
  GridLayer,
  TooltipLayer,
  useChartSeriesToggle,
  useChartViewport,
} from "@shared/ui/chart";
import React, { FC, memo, useCallback, useMemo, useState } from "react";

import { ORDER_SERIES } from "./chart-mock-data";

type TBarMode = "grouped" | "stacked" | "percent";

const BAR_MODES: { key: TBarMode; label: string }[] = [
  { key: "grouped", label: "Рядом" },
  { key: "stacked", label: "Стопкой" },
  { key: "percent", label: "100%" },
];
const DAY = 86_400_000;
const PADDING = { left: 44, bottom: 32, top: 16 };

/** Заказы по каналам: рядом, стопкой и долями; при отдалении столбцы сливаются. */
export const BarsDemo: FC = memo(() => {
  const { colors } = useTheme();
  const [mode, setMode] = useState<TBarMode>("grouped");
  const viewport = useChartViewport({ initialSpan: 10 * DAY });
  const { visibleSeries, legendProps } = useChartSeriesToggle(ORDER_SERIES);
  const series = useMemo(
    () =>
      mode === "grouped"
        ? visibleSeries
        : visibleSeries.map(item => ({ ...item, stack: "orders" })),
    [mode, visibleSeries],
  );
  const [pressed, setPressed] = useState("Нажмите на столбец");
  const handleBarPress = useCallback(
    ({ series: item, points }: BarPressEvent) =>
      setPressed(`${item.label}: ${points.map(point => point.y).join(", ")}`),
    [],
  );
  const stackMode = mode === "percent" ? "percent" : "normal";

  return (
    <Col gap={12}>
      <Row gap={8}>
        {BAR_MODES.map(({ key, label }) => (
          <Chip
            key={key}
            text={label}
            isActive={mode === key}
            onPress={() => setMode(key)}
          />
        ))}
      </Row>
      <ChartLegend {...legendProps} />
      <Chart
        series={series}
        viewport={viewport}
        stackMode={stackMode}
        xBandInset
        zoom
        height={240}
        beginAtZero
        padding={PADDING}
      >
        <GridLayer color={colors.slate200} showXLines={false} />
        <BarLayer onBarPress={handleBarPress} />
        <AxisLayerY
          tickCount={5}
          color={colors.slate400}
          labelColor={colors.textTertiary}
          formatLabel={value => (mode === "percent" ? `${value}%` : `${value}`)}
        />
        <AxisLayerX
          tickCount={4}
          ticks={"time"}
          color={colors.slate400}
          labelColor={colors.textTertiary}
        />
        <CrosshairLayer
          color={colors.slate400}
          showHorizontalLines={false}
          showMarkers={false}
        />
        <TooltipLayer
          formatRow={({ series: item, datum }) => `${item.label}: ${datum.y}`}
        />
      </Chart>
      <ChartNavigator
        series={series}
        viewport={viewport}
        stackMode={stackMode}
        paddingLeft={PADDING.left}
        windowColor={colors.blue500}
      />
      <Text textStyle={"Caption_M3"} color={"textSecondary"}>
        {pressed}
      </Text>
    </Col>
  );
});
