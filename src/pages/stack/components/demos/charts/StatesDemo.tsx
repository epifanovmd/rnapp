import { useTheme } from "@shared/lib/theme";
import { Chip, Col, EmptyState, Row } from "@shared/ui";
import {
  AreaLayer,
  AxisLayerX,
  AxisLayerY,
  Chart,
  CrosshairLayer,
  GridLayer,
  IChartSeries,
  LineLayer,
} from "@shared/ui/chart";
import React, { FC, memo, useMemo, useState } from "react";

import { createSensorSeries } from "./chart-mock-data";

type TState = "ready" | "loading" | "refreshing" | "empty" | "custom";

const STATES: { key: TState; label: string }[] = [
  { key: "ready", label: "Данные" },
  { key: "loading", label: "Загрузка" },
  { key: "refreshing", label: "Обновление" },
  { key: "empty", label: "Пусто" },
  { key: "custom", label: "Своё пустое" },
];
const NO_SERIES: IChartSeries[] = [];

const renderNoMeasurements = () => (
  <EmptyState
    title={"Замеров ещё не было"}
    description={"Подключите датчик — данные появятся через минуту."}
    pv={0}
  />
);

/** Загрузка, обновление поверх данных и пустой график. */
export const StatesDemo: FC = memo(() => {
  const { colors } = useTheme();
  const [state, setState] = useState<TState>("ready");
  const series = useMemo(
    () => [createSensorSeries(colors.blue500)],
    [colors.blue500],
  );
  const hasData = state === "ready" || state === "refreshing";

  return (
    <Col gap={12}>
      <Row gap={8} wrap>
        {STATES.map(({ key, label }) => (
          <Chip
            key={key}
            text={label}
            isActive={state === key}
            onPress={() => setState(key)}
          />
        ))}
      </Row>
      <Chart
        series={hasData ? series : NO_SERIES}
        loading={state === "loading" || state === "refreshing"}
        renderEmpty={state === "custom" ? renderNoMeasurements : undefined}
        accessibilityLabel={"Температура за сутки"}
        zoom
        height={220}
        yPaddingRatio={0.15}
        padding={{ left: 40, bottom: 32, top: 16 }}
      >
        <GridLayer color={colors.slate200} xTicks={"time"} />
        <AreaLayer curve={"smooth"} opacity={0.2} connectGaps />
        <LineLayer curve={"smooth"} strokeWidth={2} connectGaps />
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
      </Chart>
    </Col>
  );
});
