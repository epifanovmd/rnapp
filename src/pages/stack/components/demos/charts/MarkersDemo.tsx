import { useTheme } from "@shared/lib/theme";
import { Col, Text } from "@shared/ui";
import {
  AreaLayer,
  AxisLayerX,
  AxisLayerY,
  Chart,
  ChartMarker,
  CrosshairLayer,
  GridLayer,
  LineLayer,
  MarkerLayer,
} from "@shared/ui/chart";
import React, { FC, memo, useMemo, useState } from "react";

import { createSensorSeries, SENSOR_DAY_START } from "./chart-mock-data";

const HOUR = 3_600_000;

/** События на графике: формы, подписи, нажатие с выделением. */
export const MarkersDemo: FC = memo(() => {
  const { colors } = useTheme();
  const [active, setActive] = useState<ChartMarker | null>(null);
  const series = useMemo(
    () => [createSensorSeries(colors.blue500)],
    [colors.blue500],
  );
  const markers = useMemo<ChartMarker[]>(() => {
    const at = (hour: number) => ({
      kind: "series" as const,
      seriesId: "sensor",
      x: SENSOR_DAY_START + hour * HOUR,
    });
    const border = { borderColor: colors.white, borderWidth: 1.5 };

    return [
      {
        id: "start",
        label: "Старт",
        shape: "diamond",
        radius: 6,
        color: colors.green500,
        anchor: at(3),
        ...border,
      },
      {
        id: "peak",
        label: "Пик",
        shape: "pin",
        radius: 7,
        color: colors.red500,
        anchor: at(10.3),
        ...border,
      },
      {
        id: "check",
        label: "Замер",
        labelPosition: "bottom",
        shape: "circle",
        radius: 5,
        color: colors.orange500,
        anchor: at(12.1),
        ...border,
      },
      {
        id: "stop",
        label: "Стоп",
        shape: "square",
        radius: 5,
        color: colors.slate500,
        anchor: at(19.5),
        ...border,
      },
    ];
  }, [colors]);

  return (
    <Col gap={8}>
      <Chart
        series={series}
        zoom
        height={230}
        yPaddingRatio={0.2}
        padding={{ left: 40, bottom: 32, top: 16 }}
      >
        <GridLayer color={colors.slate200} xTicks={"time"} />
        <AreaLayer curve={"smooth"} opacity={0.15} connectGaps />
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
        <MarkerLayer
          markers={markers}
          activeId={active?.id}
          onMarkerPress={setActive}
          labelColor={colors.textSecondary}
        />
      </Chart>
      <Text textStyle={"Caption_M3"} color={"textSecondary"}>
        {active ? `Выбрано: ${active.label}` : "Нажмите на маркер"}
      </Text>
    </Col>
  );
});
