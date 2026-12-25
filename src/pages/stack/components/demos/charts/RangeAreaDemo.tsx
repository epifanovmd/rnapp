import { useTheme } from "@shared/lib/theme";
import {
  AreaLayer,
  AxisLayerX,
  AxisLayerY,
  Chart,
  CrosshairLayer,
  GridLayer,
  LineLayer,
  TooltipLayer,
} from "@shared/ui/chart";
import React, { FC, memo, useMemo } from "react";

import {
  createTemperatureMiddle,
  createTemperatureRange,
} from "./chart-mock-data";

/** Минимум и максимум за сутки областью, средняя — линией. */
export const RangeAreaDemo: FC = memo(() => {
  const { colors } = useTheme();
  const series = useMemo(() => {
    const span = createTemperatureRange(colors.blue500);

    return [span, createTemperatureMiddle(span, colors.orange500)];
  }, [colors.blue500, colors.orange500]);

  return (
    <Chart
      series={series}
      zoom
      height={220}
      yPaddingRatio={0.05}
      padding={{ left: 40, bottom: 32, top: 16 }}
    >
      <GridLayer color={colors.slate200} xTicks={"time"} />
      <AreaLayer
        seriesId={"range"}
        curve={"smooth"}
        gradient={false}
        opacity={0.2}
      />
      <LineLayer seriesId={"range"} curve={"smooth"} strokeWidth={1} showLow />
      <LineLayer seriesId={"middle"} curve={"smooth"} strokeWidth={2} />
      <AxisLayerY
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
      <CrosshairLayer color={colors.slate400} showHorizontalLines={false} />
      <TooltipLayer
        formatRow={({ series: { label }, datum: { y, low } }) =>
          low === undefined ? `${label}: ${y} °C` : `${label}: ${low}…${y} °C`
        }
      />
    </Chart>
  );
});
