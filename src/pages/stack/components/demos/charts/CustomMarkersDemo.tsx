import { useTheme } from "@shared/lib/theme";
import { Col, Text } from "@shared/ui";
import {
  AxisLayerX,
  AxisLayerY,
  Chart,
  ChartMarker,
  GridLayer,
  LineLayer,
  MarkerLayer,
  MarkerRenderer,
} from "@shared/ui/chart";
import React, { FC, memo, useCallback, useMemo, useState } from "react";

import { createSensorSeries, SENSOR_DAY_START } from "./chart-mock-data";
import { CountMarker } from "./CountMarker";

const HOUR = 3_600_000;
const STAR =
  "M0,-10 L2.9,-3.1 L9.5,-3.1 L4.3,1.4 L5.9,8.1 L0,4.5 L-5.9,8.1 L-4.3,1.4 L-9.5,-3.1 L-2.9,-3.1 Z";
const COUNTS: Record<string, number> = { morning: 3, evening: 12 };

/** Своя форма SVG-путём и своё содержимое на Skia. */
export const CustomMarkersDemo: FC = memo(() => {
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

    return [
      { id: "morning", radius: 11, color: colors.green500, anchor: at(4) },
      {
        id: "record",
        label: "Рекорд",
        path: STAR,
        color: colors.orange500,
        borderColor: colors.white,
        borderWidth: 1,
        anchor: at(13.3),
      },
      { id: "evening", radius: 13, color: colors.red500, anchor: at(19.5) },
    ];
  }, [colors]);

  const renderMarker = useCallback<MarkerRenderer>(
    ({ marker, radius }) =>
      COUNTS[marker.id] === undefined ? null : (
        <CountMarker
          count={COUNTS[marker.id]}
          radius={radius}
          color={marker.color}
          borderColor={colors.white}
        />
      ),
    [colors.white],
  );

  return (
    <Col gap={8}>
      <Chart
        series={series}
        zoom
        height={220}
        yPaddingRatio={0.2}
        padding={{ left: 40, bottom: 32, top: 16 }}
      >
        <GridLayer color={colors.slate200} xTicks={"time"} />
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
        <MarkerLayer
          markers={markers}
          activeId={active?.id}
          renderMarker={renderMarker}
          onMarkerPress={setActive}
          labelColor={colors.textSecondary}
        />
      </Chart>
      <Text textStyle={"Caption_M3"} color={"textSecondary"}>
        {active
          ? `Выбрано: ${active.label ?? `${COUNTS[active.id]} событий`}`
          : "Нажмите на маркер"}
      </Text>
    </Col>
  );
});
