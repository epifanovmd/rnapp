import React, { FC, useCallback, useState } from "react";
import { LayoutChangeEvent } from "react-native";

import { ChartViewport, IChartSeries, OffscreenFreeze } from "../core";
import { NavigatorCanvas } from "./NavigatorCanvas";

export interface ChartNavigatorProps {
  series: IChartSeries[];
  viewport: ChartViewport;
  /** Высота, px. По умолчанию 48. */
  height?: number;
  /** Отступы по X — как у основного графика, чтобы рамка совпала с ним по краям. */
  paddingLeft?: number;
  paddingRight?: number;
  /** Цвет линий серий (по умолчанию — цвет серии). */
  lineColor?: string;
  /** Затемнение вне окна. */
  maskColor?: string;
  /** Рамка окна и ручки. */
  windowColor?: string;
}

/**
 * Навигатор окна: мини-график всех данных и рамка видимого окна. Рамку
 * можно перетащить, тянуть за края, тап вне рамки переносит её в точку.
 * Работает на том же `ChartViewport`, что и основной график.
 */
export const ChartNavigator: FC<ChartNavigatorProps> = ({
  series,
  viewport,
  height = 48,
  paddingLeft = 16,
  paddingRight = 16,
  lineColor,
  maskColor = "rgba(100, 116, 139, 0.18)",
  windowColor = "#3B82F6",
}) => {
  const [width, setWidth] = useState(0);
  const onLayout = useCallback((event: LayoutChangeEvent) => {
    const next = event.nativeEvent.layout.width;

    setWidth(previous => (previous === next ? previous : next));
  }, []);

  return (
    <OffscreenFreeze style={{ height }} onLayout={onLayout}>
      {width > 0 && (
        <NavigatorCanvas
          series={series}
          viewport={viewport}
          width={width}
          height={height}
          paddingLeft={paddingLeft}
          paddingRight={paddingRight}
          lineColor={lineColor}
          maskColor={maskColor}
          windowColor={windowColor}
        />
      )}
    </OffscreenFreeze>
  );
};
