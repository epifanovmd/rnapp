import { useTheme } from "@shared/lib/theme";
import { Chip, Col, Row } from "@shared/ui";
import {
  AreaLayer,
  AxisLayerX,
  AxisLayerY,
  Chart,
  CrosshairLayer,
  GridLayer,
  LineGapStyle,
  LineLayer,
  TooltipLayer,
} from "@shared/ui/chart";
import React, { FC, memo, useMemo, useState } from "react";

import { createSensorSeries } from "./chart-mock-data";

const GAP_BRIDGE: LineGapStyle = { lineType: "dashed", opacity: 0.6 };

type TGapMode = "empty" | "bridge" | "connect";

const GAP_MODES: { key: TGapMode; label: string }[] = [
  { key: "empty", label: "Пусто" },
  { key: "bridge", label: "Пунктир" },
  { key: "connect", label: "Соединить" },
];

/** Датчик с пропусками связи: разрыв, пунктир через него или сплошная линия. */
export const GapsDemo: FC = memo(() => {
  const { colors } = useTheme();
  const [mode, setMode] = useState<TGapMode>("empty");
  const series = useMemo(
    () => [createSensorSeries(colors.blue500)],
    [colors.blue500],
  );
  const connectGaps = mode === "connect";

  return (
    <Col gap={12}>
      <Row gap={8}>
        {GAP_MODES.map(({ key, label }) => (
          <Chip
            key={key}
            text={label}
            isActive={mode === key}
            onPress={() => setMode(key)}
          />
        ))}
      </Row>
      <Chart
        series={series}
        zoom
        height={220}
        yPaddingRatio={0.15}
        padding={{ left: 40, bottom: 32, top: 16 }}
      >
        <GridLayer color={colors.slate200} xTicks={"time"} />
        <AreaLayer curve={"smooth"} opacity={0.2} connectGaps={connectGaps} />
        <LineLayer
          curve={"smooth"}
          strokeWidth={2}
          connectGaps={connectGaps}
          gapStyle={mode === "bridge" ? GAP_BRIDGE : undefined}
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
    </Col>
  );
});
