import { DerivedValue, useDerivedValue } from "react-native-reanimated";

import {
  scaleToRange,
  useChartActiveIndices,
  useChartGeometry,
  useChartGesture,
  useChartSeries,
  useSeriesYScale,
} from "../../core";

export interface TooltipAnchorOptions {
  /** К точке первой серии, а не к пальцу. */
  anchorToPoint: boolean;
  /** Учитывать второе касание: привязка — посередине. */
  showSecondTouch: boolean;
}

export interface TooltipAnchor {
  /** Точка привязки, px. */
  anchor: DerivedValue<{ x: number; y: number }>;
  /** Индексы точек обоих касаний; -1 — касания нет. */
  indices: DerivedValue<number[]>;
}

/** К чему привязан тултип и какие точки он показывает. */
export const useTooltipAnchor = ({
  anchorToPoint,
  showSecondTouch,
}: TooltipAnchorOptions): TooltipAnchor => {
  const { series, seriesShared } = useChartSeries();
  const { xScale } = useChartGeometry();
  const yScale = useSeriesYScale(series[0]?.id);
  const { touchX, touchY, touchX2, touchY2, isSecondActive } =
    useChartGesture();
  const { activeIndices, activeIndices2 } = useChartActiveIndices();

  const indices = useDerivedValue(
    () => [
      activeIndices.value[0] ?? -1,
      showSecondTouch ? (activeIndices2.value[0] ?? -1) : -1,
    ],
    [activeIndices, activeIndices2, showSecondTouch],
  );

  const anchor = useDerivedValue(() => {
    const resolve = (index: number, x: number, y: number) => {
      const columns = seriesShared.value[0]?.levels[0];

      return anchorToPoint &&
        columns &&
        index >= 0 &&
        !Number.isNaN(columns.ys[index] ?? NaN)
        ? {
            x: scaleToRange(xScale.value, columns.xs[index]),
            y: scaleToRange(yScale.value, columns.ys[index]),
          }
        : { x, y };
    };

    const first = resolve(indices.value[0], touchX.value, touchY.value);

    if (!showSecondTouch || !isSecondActive.value) {
      return first;
    }

    const second = resolve(indices.value[1], touchX2.value, touchY2.value);

    return { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 };
  }, [
    anchorToPoint,
    showSecondTouch,
    indices,
    seriesShared,
    xScale,
    yScale,
    touchX,
    touchY,
    touchX2,
    touchY2,
    isSecondActive,
  ]);

  return { anchor, indices };
};
