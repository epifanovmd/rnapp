import type { SharedValue } from "react-native-reanimated";

import type { ChartPoint, IChartSeries } from "../../core/types";
import type { SkFont } from "../../core/utils/label-style";
import type { TooltipContent } from "./tooltip-content";

export interface ActiveTooltipPoint {
  series: IChartSeries;
  datum: ChartPoint;
  /** Разрешённый цвет точки (собственный `series.color` либо встроенная палитра по кругу). */
  color: string;
  /** Каким пальцем выбрана точка: `"primary"` — первым, `"secondary"` — вторым (`Chart.twoFingerEnabled`). */
  touch: "primary" | "secondary";
}

/**
 * Расположение тултипа во время касания:
 * - `"above-left"` — следует за пальцем/точкой: над ним и слева, пока хватает
 *   места, у левого края — справа (`offset`, `anchorToPoint`);
 * - `"top-left"` / `"top-right"` — закреплён в верхнем углу области графика (внутри `padding`);
 * - `"follow"` — следует за пальцем/точкой со стороны `side`, прижимаясь к краям.
 */
export type TooltipPlacement =
  "above-left" | "top-left" | "top-right" | "follow";

export type TooltipSide = "top" | "bottom" | "left" | "right";

export interface TooltipLayerProps {
  /** Скрывает весь слой без размонтирования. */
  visible?: boolean;
  /** Расположение тултипа. По умолчанию `"above-left"`. */
  placement?: TooltipPlacement;
  /** px. Отступ от точки привязки (`"above-left"` и `"follow"`). */
  offset?: number;
  backgroundColor?: string;
  textColor?: string;
  fontSize?: number;
  /** Передаётся в matchFont. */
  fontFamily?: string;
  /** Скругление, px. По умолчанию 8. */
  borderRadius?: number;
  /** Рамка; без цвета не рисуется. */
  borderColor?: string;
  /** px. По умолчанию 1. */
  borderWidth?: number;
  /** Внутренние отступы, px. */
  paddingX?: number;
  paddingY?: number;
  /** Точка цвета серии у строки. По умолчанию `true`. */
  showDots?: boolean;
  /** Заголовок над строками, полужирный: дата, подпись точки. */
  formatTitle?: (points: ActiveTooltipPoint[]) => string;
  /** По умолчанию — `textColor`. */
  titleColor?: string;
  /** Порядок строк, как у `Array.sort`; по умолчанию — порядок серий. */
  sortPoints?: (a: ActiveTooltipPoint, b: ActiveTooltipPoint) => number;
  /** Форматирует строку одной серии (по умолчанию — `"label: value"`). */
  formatRow?: (point: ActiveTooltipPoint) => string;
  /** Привязывать тултип к пиксельной позиции активной точки первой серии, а не к сырой позиции пальца (`"above-left"` и `"follow"`). */
  anchorToPoint?: boolean;
  /** Сторона от точки привязки (только `placement="follow"`). */
  side?: TooltipSide;
  /** При двух пальцах (`Chart.twoFingerEnabled`) показывать строки обеих точек, слева направо. По умолчанию `true`. */
  showSecondTouch?: boolean;
  /** Срабатывает при показе/скрытии тултипа (по `isActive`). */
  onVisibilityChange?: (visible: boolean) => void;
}

export interface TooltipRowProps {
  index: number;
  content: SharedValue<TooltipContent>;
  font: SkFont;
  fontSize: number;
  textColor: string;
  paddingX: number;
  paddingY: number;
  rowHeight: number;
  dotRadius: number;
  showDots: boolean;
  /** Сколько строк занято выше (заголовок). */
  rowOffset: number;
}
