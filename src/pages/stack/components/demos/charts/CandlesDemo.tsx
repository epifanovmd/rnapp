import { useTheme } from "@shared/lib/theme";
import { Chip, Col, Row } from "@shared/ui";
import {
  AxisLayerX,
  AxisLayerY,
  BarColorResolver,
  BarLayer,
  CandleLayer,
  CandleVariant,
  Chart,
  ChartNavigator,
  ChartRightAxisOptions,
  ChartYDomainResolver,
  CrosshairLayer,
  CurrentValueLineLayer,
  formatTimeTick,
  GridLayer,
  TooltipLayer,
  useChartViewport,
} from "@shared/ui/chart";
import React, { FC, memo, useCallback, useMemo, useState } from "react";

import { createCandleSeries } from "./chart-mock-data";

const VARIANTS: { key: CandleVariant; label: string }[] = [
  { key: "candle", label: "Свечи" },
  { key: "hollow", label: "Контур" },
  { key: "ohlc", label: "OHLC" },
];
const HOUR = 3_600_000;
const PADDING = { left: 12, right: 52, bottom: 32, top: 16 };
const PRICE_ID = "price";
const VOLUME_IDS = ["volume"];

/** Объёмы занимают нижнюю пятую часть графика. */
const volumeDomain: ChartYDomainResolver = extent => {
  "worklet";

  return [0, extent[1] * 5];
};
const VOLUME_AXIS: ChartRightAxisOptions = { domain: volumeDomain };

/** Свечи с объёмами: при отдалении сливаются в старший таймфрейм. */
export const CandlesDemo: FC = memo(() => {
  const { colors } = useTheme();
  const [variant, setVariant] = useState<CandleVariant>("candle");
  const viewport = useChartViewport({ initialSpan: 60 * HOUR });
  const series = useMemo(
    () => createCandleSeries(colors.blue500, colors.slate500),
    [colors.blue500, colors.slate500],
  );
  const getVolumeColor = useCallback<BarColorResolver>(
    ({ meta }) => (meta === "up" ? colors.green500 : colors.red500),
    [colors.green500, colors.red500],
  );
  const priceSeries = useMemo(() => series.slice(0, 1), [series]);
  const formatRow = useCallback(
    ({
      series: { id },
      datum: { open, high, low, y },
    }: {
      series: { id: string };
      datum: { open?: number; high?: number; low?: number; y: number };
    }) =>
      id === "volume"
        ? `Объём ${y}`
        : `О ${open}  М ${high}  Мин ${low}  З ${y}`,
    [],
  );

  return (
    <Col gap={12}>
      <Row gap={8}>
        {VARIANTS.map(({ key, label }) => (
          <Chip
            key={key}
            text={label}
            isActive={variant === key}
            onPress={() => setVariant(key)}
          />
        ))}
      </Row>
      <Chart
        series={series}
        viewport={viewport}
        rightAxis={VOLUME_AXIS}
        xBandInset
        zoom
        height={280}
        yPaddingRatio={0.1}
        padding={PADDING}
      >
        <GridLayer color={colors.slate200} xTicks={"time"} />
        <BarLayer
          seriesIds={VOLUME_IDS}
          getColor={getVolumeColor}
          opacity={0.4}
          radius={1}
          gap={0.25}
          inactiveOpacity={1}
        />
        <CandleLayer
          seriesId={PRICE_ID}
          variant={variant}
          upColor={colors.green500}
          downColor={colors.red500}
        />
        <CurrentValueLineLayer
          seriesId={PRICE_ID}
          color={colors.blue500}
          labelTextColor={colors.white}
        />
        <AxisLayerY
          position={"right"}
          tickCount={5}
          color={colors.slate400}
          labelColor={colors.textTertiary}
        />
        <AxisLayerX
          tickCount={4}
          ticks={"time"}
          color={colors.slate400}
          labelColor={colors.textTertiary}
        />
        <CrosshairLayer
          color={colors.slate400}
          showMarkers={false}
          showHorizontalLines={false}
          showXLabel
          xLabelFormatter={formatTimeTick}
        />
        <TooltipLayer placement={"top-left"} formatRow={formatRow} />
      </Chart>
      <ChartNavigator
        series={priceSeries}
        viewport={viewport}
        paddingLeft={PADDING.left}
        paddingRight={PADDING.right}
        windowColor={colors.blue500}
      />
    </Col>
  );
});
