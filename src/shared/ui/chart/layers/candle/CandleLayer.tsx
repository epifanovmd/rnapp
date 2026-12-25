import { Group } from "@shopify/react-native-skia";
import React, { memo, useMemo } from "react";
import { useDerivedValue } from "react-native-reanimated";

import {
  BandSizing,
  clipToPlotX,
  resolveBandFrame,
  useChartGeometry,
  useChartSeries,
  useChartTheme,
  useSeriesYScale,
  useSyncedSharedValue,
} from "../../core";
import type { CandlePathInput } from "./build-candle-path";
import type { CandleVariant } from "./candle-layout";
import { buildCandleLevels } from "./candle-levels";
import { CandlesPath } from "./CandlesPath";

export type { CandleVariant } from "./candle-layout";

export interface CandleLayerProps {
  /** Скрывает весь слой без размонтирования. */
  visible?: boolean;
  /** Какая серия; без него — первая со свечами (`ChartDatum.open`). */
  seriesId?: string;
  /** По умолчанию `"candle"`. */
  variant?: CandleVariant;
  /** Цвет растущих свечей. */
  upColor?: string;
  /** Цвет падающих свечей. */
  downColor?: string;
  /** Толщина теней, контура и засечек, px. По умолчанию 1. */
  lineWidth?: number;
  /** Фиксированная ширина тела, px. По умолчанию — по шагу точек. */
  bodyWidth?: number;
  /** Уже этого тела не бывают: при отдалении соседние свечи сливаются, px. По умолчанию 3. */
  minBodyWidth?: number;
  /** px. По умолчанию 24. */
  maxBodyWidth?: number;
  /** Просвет между свечами — доля шага, 0–1. По умолчанию 0.25. */
  gap?: number;
  /** 0–1. */
  opacity?: number;
}

/**
 * Свечи: точка с `open`, `high`, `low`, где `y` — закрытие. При отдалении
 * соседние сливаются в свечу старшего таймфрейма.
 */
export const CandleLayer = memo(
  ({
    visible = true,
    seriesId,
    variant = "candle",
    upColor: upColorProp,
    downColor: downColorProp,
    lineWidth = 1,
    bodyWidth,
    minBodyWidth = 3,
    maxBodyWidth = 24,
    gap = 0.25,
    opacity = 1,
  }: CandleLayerProps) => {
    const theme = useChartTheme();
    const upColor = upColorProp ?? theme.upColor;
    const downColor = downColorProp ?? theme.downColor;
    const { columns, interval } = useChartSeries();
    const { xScale, plot } = useChartGeometry();
    const target = columns.find(item =>
      seriesId === undefined
        ? item.levels[0].candles !== undefined
        : item.id === seriesId,
    );
    const yScale = useSeriesYScale(target?.id);
    const levels = useSyncedSharedValue(
      useMemo(
        () => (target ? buildCandleLevels(target.levels[0]) : []),
        [target],
      ),
    );
    const sizing = useMemo<BandSizing>(
      () => ({
        fixedWidth: bodyWidth,
        minWidth: minBodyWidth,
        maxWidth: maxBodyWidth,
        gap,
        groupGap: 0,
      }),
      [bodyWidth, minBodyWidth, maxBodyWidth, gap],
    );

    const input = useDerivedValue<CandlePathInput | null>(() => {
      if (levels.value.length === 0) return null;

      const frame = resolveBandFrame(
        levels.value,
        xScale.value,
        interval,
        0,
        1,
        sizing,
      );

      return frame
        ? {
            level: levels.value[frame.level],
            frame,
            xScale: xScale.value,
            yScale: yScale.value,
          }
        : null;
    }, [levels, xScale, yScale, interval, sizing]);

    if (!visible) {
      return null;
    }

    const pathProps = { input, variant, lineWidth, opacity };

    return (
      <Group clip={clipToPlotX(plot)}>
        <CandlesPath {...pathProps} isUp color={upColor} />
        <CandlesPath {...pathProps} isUp={false} color={downColor} />
      </Group>
    );
  },
);
