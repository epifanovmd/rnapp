import { useTheme } from "@shared/lib/theme";
import {
  AxisLayerX,
  AxisLayerY,
  Chart,
  CrosshairLayer,
  GridLayer,
  LineLayer,
  ReferenceBandLayer,
  ReferenceLineLayer,
  TooltipLayer,
} from "@shared/ui/chart";
import React, { FC, memo, useMemo } from "react";

import { createSensorSeries, SENSOR_DAY_START } from "./chart-mock-data";

const HOUR = 3_600_000;
const LIMIT = 28;
const Y_INCLUDE = [LIMIT];

/** Норма, лимит, ночь и событие поверх температуры. */
export const ReferenceDemo: FC = memo(() => {
  const { colors } = useTheme();
  const series = useMemo(
    () => [createSensorSeries(colors.blue500)],
    [colors.blue500],
  );

  return (
    <Chart
      series={series}
      zoom
      height={260}
      yPaddingRatio={0.1}
      yInclude={Y_INCLUDE}
      padding={{ left: 40, bottom: 32, top: 16 }}
    >
      <GridLayer color={colors.slate200} xTicks={"time"} />
      <ReferenceBandLayer
        axis={"x"}
        to={SENSOR_DAY_START + 6 * HOUR}
        color={colors.slate500}
        label={"Ночь"}
      />
      <ReferenceBandLayer
        from={20}
        to={24}
        color={colors.green500}
        opacity={0.18}
        label={"Норма"}
        labelPosition={"end"}
      />
      <LineLayer curve={"smooth"} strokeWidth={2} connectGaps />
      <ReferenceLineLayer
        value={LIMIT}
        color={colors.red500}
        label={`Лимит ${LIMIT} °C`}
        labelPosition={"end"}
        labelBackground={colors.red500}
        labelTextColor={colors.white}
      />
      <ReferenceLineLayer
        axis={"x"}
        value={SENSOR_DAY_START + 15 * HOUR}
        color={colors.orange500}
        lineType={"solid"}
        label={"Проветривание"}
        labelPosition={"end"}
      />
      <AxisLayerY
        tickCount={4}
        color={colors.slate400}
        labelColor={colors.textTertiary}
      />
      <AxisLayerX
        tickCount={4}
        ticks={"time"}
        color={colors.slate400}
        labelColor={colors.textTertiary}
      />
      <CrosshairLayer color={colors.slate400} />
      <TooltipLayer formatRow={({ datum }) => `${datum.y} °C`} />
    </Chart>
  );
});
