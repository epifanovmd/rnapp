import { useTheme } from "@shared/lib/theme";
import { Chip, Col, Row } from "@shared/ui";
import {
  ActivePoint,
  ActiveTooltipPoint,
  AxisLayerX,
  AxisLayerY,
  Chart,
  CrosshairLayer,
  formatTimeTick,
  GridLayer,
  LineLayer,
  TooltipLayer,
  TooltipOverlay,
} from "@shared/ui/chart";
import React, { FC, memo, useCallback, useState } from "react";

import { TASK_SERIES } from "./chart-mock-data";
import { TooltipCard } from "./TooltipCard";

const formatTitle = ([{ datum }]: { datum: { x: number } }[]) =>
  formatTimeTick(datum.x, "day");
const formatRow = ({ series, datum }: ActiveTooltipPoint) =>
  `${series.label}: ${datum.y}`;
const byValueDesc = (a: ActiveTooltipPoint, b: ActiveTooltipPoint) =>
  b.datum.y - a.datum.y;

/** Тултип с заголовком и своим видом — на холсте и из компонентов кита. */
export const TooltipsDemo: FC = memo(() => {
  const { colors } = useTheme();
  const [isNative, setIsNative] = useState(false);
  const renderTooltip = useCallback(
    (points: ActivePoint[]) => (
      <TooltipCard title={formatTitle(points)} points={points} />
    ),
    [],
  );

  return (
    <Col gap={12}>
      <Row gap={8}>
        <Chip
          text={"На холсте"}
          isActive={!isNative}
          onPress={() => setIsNative(false)}
        />
        <Chip
          text={"Из кита"}
          isActive={isNative}
          onPress={() => setIsNative(true)}
        />
      </Row>
      <Chart
        series={TASK_SERIES}
        height={220}
        yPaddingRatio={0.1}
        padding={{ left: 48, bottom: 32, top: 16 }}
        overlay={
          isNative ? (
            <TooltipOverlay render={renderTooltip} anchorToPoint />
          ) : undefined
        }
      >
        <GridLayer color={colors.slate200} xTicks={"time"} />
        <LineLayer curve={"smooth"} strokeWidth={2} />
        <AxisLayerY
          tickCount={4}
          color={colors.slate400}
          labelColor={colors.textTertiary}
        />
        <AxisLayerX
          tickCount={5}
          ticks={"time"}
          color={colors.slate400}
          labelColor={colors.textTertiary}
        />
        <CrosshairLayer color={colors.slate400} showHorizontalLines={false} />
        <TooltipLayer
          visible={!isNative}
          formatTitle={formatTitle}
          formatRow={formatRow}
          sortPoints={byValueDesc}
          backgroundColor={colors.surface}
          borderColor={colors.border}
          textColor={colors.textSecondary}
          titleColor={colors.textPrimary}
          borderRadius={12}
          paddingX={10}
          paddingY={8}
        />
      </Chart>
    </Col>
  );
});
