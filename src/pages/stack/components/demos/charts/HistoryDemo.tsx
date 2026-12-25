import { useTheme } from "@shared/lib/theme";
import { Col, Text } from "@shared/ui";
import {
  ActivePoint,
  AreaLayer,
  AxisLayerX,
  AxisLayerY,
  Chart,
  CrosshairLayer,
  formatTimeTick,
  GridLayer,
  IChartSeries,
  LineLayer,
  useChartViewport,
} from "@shared/ui/chart";
import React, {
  FC,
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { createHistoryPage } from "./chart-mock-data";

const DAY = 86_400_000;
const MAX_PAGES = 5;
/** Имитация ответа сервера, мс. */
const LOAD_DELAY = 700;

/** Подгрузка истории у левого края и события графика. */
export const HistoryDemo: FC = memo(() => {
  const { colors } = useTheme();
  const viewport = useChartViewport({ initialSpan: 14 * DAY });
  const [pages, setPages] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [event, setEvent] = useState("Прокрутите влево");
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    },
    [],
  );

  const series = useMemo<IChartSeries[]>(
    () => [
      {
        id: "history",
        label: "Шаги",
        color: colors.green500,
        data: Array.from({ length: pages }, (_, index) =>
          createHistoryPage(pages - 1 - index),
        ).flat(),
      },
    ],
    [pages, colors.green500],
  );

  const loadHistory = useCallback(() => {
    if (isLoading || pages >= MAX_PAGES) return;

    setIsLoading(true);
    timerRef.current = setTimeout(() => {
      setPages(previous => previous + 1);
      setIsLoading(false);
    }, LOAD_DELAY);
  }, [isLoading, pages]);
  const handlePointPress = useCallback(([{ datum }]: ActivePoint[]) => {
    setEvent(`Нажатие: ${formatTimeTick(datum.x)} — ${datum.y}`);
  }, []);
  const handlePanStart = useCallback(() => setEvent("Прокрутка"), []);
  const handlePanEnd = useCallback(() => setEvent("Прокрутка закончилась"), []);
  const handleZoomEnd = useCallback(
    ({ start, end }: { start: number; end: number }) =>
      setEvent(`Зум: ${Math.round((end - start) / DAY)} дн.`),
    [],
  );

  return (
    <Col gap={8}>
      <Chart
        series={series}
        viewport={viewport}
        zoom
        height={200}
        beginAtZero
        padding={{ left: 48, bottom: 32, top: 16 }}
        onPointPress={handlePointPress}
        onPanStart={handlePanStart}
        onPanEnd={handlePanEnd}
        onZoomEnd={handleZoomEnd}
        onReachStart={loadHistory}
      >
        <GridLayer color={colors.slate200} xTicks={"time"} />
        <AreaLayer opacity={0.2} />
        <LineLayer strokeWidth={2} />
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
      <Text textStyle={"Caption_M3"} color={"textSecondary"}>
        {`${event} · загружено ${pages} из ${MAX_PAGES}${isLoading ? ", ещё грузится…" : ""}`}
      </Text>
    </Col>
  );
});
