import { useIsFocused } from "@react-navigation/native";
import { Button, Chip, Col, Row, Text } from "@shared/ui";
import type { IChartSeries } from "@shared/ui/chart";
import React, { FC, memo, useCallback, useEffect, useState } from "react";

import {
  appendBigDataPoint,
  createBigData,
  IBigDataConfig,
  TBigDataKind,
} from "./big-data-series";
import { BigDataChart } from "./BigDataChart";
import { FrameStatsText } from "./FrameStatsText";

const POINTS = [100_000, 300_000, 1_000_000];
const SERIES_COUNTS = [1, 3];
const KINDS: { key: TBigDataKind; label: string }[] = [
  { key: "line", label: "Линия" },
  { key: "area", label: "Область" },
  { key: "bars", label: "Столбцы" },
  { key: "candles", label: "Свечи" },
];
const LIVE_INTERVAL = 1000;
const INITIAL: IBigDataConfig = {
  points: POINTS[0],
  seriesCount: 1,
  kind: "line",
};

interface IBuild {
  /** Меняется с настройками — график строится заново. */
  id: number;
  series: IChartSeries[];
  startedAt: number;
}

const formatPoints = (points: number) => points.toLocaleString("ru-RU");

/**
 * До миллиона точек: уровень детализации выбирается по окну. Данные строятся
 * по нажатию, чтобы не тормозить открытие экрана.
 */
export const BigDataDemo: FC = memo(() => {
  const isFocused = useIsFocused();
  const [config, setConfig] = useState(INITIAL);
  const [build, setBuild] = useState<IBuild | null>(null);
  const [duration, setDuration] = useState<number | null>(null);
  const [isLive, setIsLive] = useState(false);

  const rebuild = useCallback((next: IBigDataConfig) => {
    const series = createBigData(next);

    setConfig(next);
    setDuration(null);
    setBuild(previous => ({
      id: (previous?.id ?? 0) + 1,
      series,
      startedAt: performance.now(),
    }));
  }, []);

  // Тикает, только пока экран виден.
  useEffect(() => {
    if (!isLive || !isFocused) return;

    const timer = setInterval(
      () =>
        setBuild(
          previous =>
            previous && {
              ...previous,
              series: appendBigDataPoint(previous.series),
              startedAt: performance.now(),
            },
        ),
      LIVE_INTERVAL,
    );

    return () => clearInterval(timer);
  }, [isLive, isFocused]);

  if (!build) {
    return (
      <Button
        title={`Построить ${formatPoints(config.points)} точек`}
        appearance={"outline"}
        onPress={() => rebuild(config)}
      />
    );
  }

  return (
    <Col gap={12}>
      <Row gap={8} wrap>
        {POINTS.map(points => (
          <Chip
            key={points}
            text={formatPoints(points)}
            isActive={config.points === points}
            onPress={() => rebuild({ ...config, points })}
          />
        ))}
        {SERIES_COUNTS.map(seriesCount => (
          <Chip
            key={seriesCount}
            text={`×${seriesCount}`}
            isActive={config.seriesCount === seriesCount}
            onPress={() => rebuild({ ...config, seriesCount })}
          />
        ))}
      </Row>
      <Row gap={8} wrap>
        {KINDS.map(({ key, label }) => (
          <Chip
            key={key}
            text={label}
            isActive={config.kind === key}
            onPress={() => rebuild({ ...config, kind: key })}
          />
        ))}
        <Chip
          text={"Live"}
          isActive={isLive}
          onPress={() => setIsLive(previous => !previous)}
        />
      </Row>
      <BigDataChart
        key={build.id}
        series={build.series}
        kind={config.kind}
        startedAt={build.startedAt}
        onDrawn={setDuration}
      />
      <Col gap={2}>
        <Text textStyle={"Caption_M3"} color={"textSecondary"}>
          {duration === null
            ? "Строю…"
            : `${isLive ? "Обновление" : "Построение"}: ${duration} мс`}
        </Text>
        <FrameStatsText />
      </Col>
    </Col>
  );
});
