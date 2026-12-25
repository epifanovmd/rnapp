import { useTheme } from "@shared/lib/theme";
import { Chip, Col, Row } from "@shared/ui";
import {
  AxisLayerX,
  AxisLayerY,
  Chart,
  CrosshairLayer,
  CurveType,
  formatTimeTick,
  GridLayer,
  LineLayer,
  LinePointsStyle,
} from "@shared/ui/chart";
import React, { FC, memo, useMemo, useState } from "react";

import { TASK_SERIES } from "./chart-mock-data";

const CURVES: { key: CurveType; label: string }[] = [
  { key: "linear", label: "Отрезки" },
  { key: "smooth", label: "Сглаженная" },
  { key: "step", label: "Ступени" },
];
const formatDay = (value: number) => formatTimeTick(value, "day");
const formatCount = (value: number) => String(Math.round(value));

/** Форма линии, кружки на точках, выделение серии и свободное перекрестие. */
export const LineStylesDemo: FC = memo(() => {
  const { colors } = useTheme();
  const [curve, setCurve] = useState<CurveType>("linear");
  const [isFree, setIsFree] = useState(false);
  const [activeId, setActiveId] = useState<string>();
  const points = useMemo<LinePointsStyle>(
    () => ({ radius: 3.5, borderColor: colors.white }),
    [colors.white],
  );

  return (
    <Col gap={12}>
      <Row gap={8} wrap>
        {CURVES.map(({ key, label }) => (
          <Chip
            key={key}
            text={label}
            isActive={curve === key}
            onPress={() => setCurve(key)}
          />
        ))}
        <Chip
          text={"Свободное перекрестие"}
          isActive={isFree}
          onPress={() => setIsFree(previous => !previous)}
        />
      </Row>
      <Row gap={8} wrap>
        {TASK_SERIES.map(({ id, label }) => (
          <Chip
            key={id}
            text={label}
            isActive={activeId === id}
            onPress={() =>
              setActiveId(previous => (previous === id ? undefined : id))
            }
          />
        ))}
      </Row>
      <Chart
        series={TASK_SERIES}
        activeSeriesId={activeId}
        zoom
        height={220}
        yPaddingRatio={0.1}
        padding={{ left: 48, bottom: 32, top: 16 }}
      >
        <GridLayer xTicks={"time"} />
        <LineLayer curve={curve} strokeWidth={2} showPoints={points} />
        <AxisLayerY tickCount={4} />
        <AxisLayerX tickCount={5} ticks={"time"} />
        <CrosshairLayer
          snap={!isFree}
          haptics
          showXLabel
          showYLabels={isFree}
          xLabelFormatter={formatDay}
          yLabelFormatter={formatCount}
        />
      </Chart>
    </Col>
  );
});
