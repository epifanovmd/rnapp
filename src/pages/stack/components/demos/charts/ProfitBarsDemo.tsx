import { useTheme } from "@shared/lib/theme";
import {
  AxisLayerX,
  AxisLayerY,
  BarLayer,
  BarValuesOptions,
  Chart,
  GridLayer,
  ReferenceLineLayer,
} from "@shared/ui/chart";
import React, { FC, memo, useMemo } from "react";

import { createProfitSeries } from "./chart-mock-data";

/** Прибыль и убыток: цвет по знаку, подписи значений, скругление от нуля. */
export const ProfitBarsDemo: FC = memo(() => {
  const { colors } = useTheme();
  const series = useMemo(
    () => [createProfitSeries(colors.green500)],
    [colors.green500],
  );
  const values = useMemo<BarValuesOptions>(
    () => ({
      color: colors.textSecondary,
      format: ({ y }) => (y > 0 ? `+${y}` : `${y}`),
    }),
    [colors.textSecondary],
  );

  return (
    <Chart
      series={series}
      xBandInset
      height={220}
      beginAtZero
      yPaddingRatio={0.15}
      padding={{ left: 40, bottom: 32, top: 16 }}
    >
      <GridLayer color={colors.slate200} showXLines={false} />
      <BarLayer
        radius={5}
        gap={0.35}
        negativeColor={colors.red500}
        gradientTo={0.6}
        showValues={values}
      />
      <ReferenceLineLayer
        value={0}
        color={colors.slate400}
        lineType={"solid"}
      />
      <AxisLayerY
        tickCount={5}
        showAxisLine={false}
        labelColor={colors.textTertiary}
      />
      <AxisLayerX
        tickCount={12}
        ticks={"time"}
        color={colors.slate400}
        labelColor={colors.textTertiary}
      />
    </Chart>
  );
});
