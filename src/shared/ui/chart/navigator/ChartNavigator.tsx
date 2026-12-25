import React, { FC, useCallback, useState } from "react";
import { LayoutChangeEvent } from "react-native";

import {
  ChartViewport,
  IChartSeries,
  OffscreenFreeze,
  StackMode,
  useResolvedChartTheme,
  withOpacity,
} from "../core";
import { NavigatorCanvas } from "./NavigatorCanvas";

export interface ChartNavigatorProps {
  series: IChartSeries[];
  viewport: ChartViewport;
  /** Как у основного графика. */
  stackMode?: StackMode;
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
  stackMode,
  height = 48,
  paddingLeft = 16,
  paddingRight = 16,
  lineColor,
  maskColor: maskColorProp,
  windowColor: windowColorProp,
}) => {
  const theme = useResolvedChartTheme();
  const maskColor = maskColorProp ?? withOpacity(theme.axisColor, 0.2);
  const windowColor = windowColorProp ?? theme.accentColor;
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
          stackMode={stackMode}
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
