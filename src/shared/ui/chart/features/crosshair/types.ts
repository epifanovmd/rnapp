import type { DerivedValue, SharedValue } from "react-native-reanimated";

import type {
  ChartDimensions,
  ChartYAxisId,
  ChipLabel,
  IChartSeries,
  LinearScale,
  SeriesColumns,
} from "../../core";
import type { LineDashType } from "../../core/utils/dash-pattern";
import type { SkFont } from "../../core/utils/label-style";
import type { CrosshairLabels } from "./crosshair-labels";

export interface CrosshairLayerProps {
  /** Скрывает весь слой без размонтирования. */
  visible?: boolean;
  /** Цвет вертикальной линии (и второй линии, если `secondLineColor` не задан). */
  color?: string;
  /** Толщина линий (px). */
  strokeWidth?: number;
  /** Радиус маркера в активной точке каждой серии. */
  markerRadius?: number;
  showMarkers?: boolean;
  showVerticalLine?: boolean;
  /** Горизонтальные линии на уровне активного значения каждой серии. */
  showHorizontalLines?: boolean;
  /** Цвет горизонтальных линий (по умолчанию — `color`). */
  horizontalLineColor?: string;
  lineType?: LineDashType;
  /** Свой паттерн штрихов (px); учитывается только если `lineType` не `"solid"`. */
  dashArray?: number[];
  showXLabel?: boolean;
  /** С какой стороны рисовать чип X (независимо от `position` у `AxisLayer`). */
  xLabelPosition?: "top" | "bottom";
  /** Форматирует значение X для чипа. */
  xLabelFormatter?: (value: number) => string;
  showYLabels?: boolean;
  /** С какой стороны рисовать чипы Y. По умолчанию — со стороны оси серии. */
  yLabelPosition?: "left" | "right";
  /** Форматирует значение Y для чипа конкретной серии. */
  yLabelFormatter?: (value: number, series: IChartSeries) => string;
  /** Направление подписи X: наружу (в padding) или внутрь графика. */
  labelSideX?: "in" | "out";
  /** Направление подписи Y: наружу (в padding) или внутрь графика. */
  labelSideY?: "in" | "out";
  labelFontSize?: number;
  labelFontFamily?: string;
  labelBackground?: string;
  labelTextColor?: string;
  /**
   * К ближайшей точке данных; `false` — ровно под пальцем: одна горизонталь, а
   * чипы показывают значения шкал. По умолчанию `true`.
   */
  snap?: boolean;
  /** Виброотклик при смене точки (только `snap`). По умолчанию `false`. */
  haptics?: boolean;
  /** Рисовать вторую линию, пока активно второе касание (нужен `Chart.twoFingerEnabled`). */
  showSecondTouch?: boolean;
  /** Цвет второй линии/чипов (по умолчанию — как у первой, `color`). */
  secondLineColor?: string;
}

export interface CrosshairLineProps {
  series: IChartSeries[];
  seriesShared: SharedValue<SeriesColumns[]>;
  dimensions: ChartDimensions;
  xScale: DerivedValue<LinearScale>;
  yScales: Record<ChartYAxisId, DerivedValue<LinearScale>>;
  touchX: SharedValue<number>;
  active: SharedValue<boolean>;
  activeIndices: DerivedValue<number[]>;
  color: string;
  strokeWidth: number;
  markerRadius: number;
  showVerticalLine: boolean;
  showMarkers: boolean;
  showHorizontalLines: boolean;
  horizontalLineColor?: string;
  dashIntervals?: number[];
  showXLabel: boolean;
  xLabelPosition: "top" | "bottom";
  xLabelFormatter: (value: number) => string;
  showYLabels: boolean;
  yLabelPosition?: "left" | "right";
  yLabelFormatter: (value: number, series: IChartSeries) => string;
  labelSideX?: "in" | "out";
  labelSideY?: "in" | "out";
  font: SkFont;
  fontSize: number;
  labelBackground: string;
  labelTextColor: string;
}

export interface CrosshairSeriesIndicatorProps {
  seriesIndex: number;
  labels: SharedValue<CrosshairLabels>;
  seriesShared: SharedValue<SeriesColumns[]>;
  activeIndices: DerivedValue<number[]>;
  xScale: DerivedValue<LinearScale>;
  yScale: DerivedValue<LinearScale>;
  color: string;
  radius: number;
  strokeWidth: number;
  dashIntervals?: number[];
  left: number;
  right: number;
  canvasWidth: number;
  canvasHeight: number;
  showMarker: boolean;
  showHorizontalLine: boolean;
  horizontalLineColor?: string;
  labelSide?: "in" | "out";
  showLabel: boolean;
  labelPosition: "left" | "right";
  font: SkFont;
  fontSize: number;
  labelBackground: string;
  labelTextColor: string;
}

export interface CrosshairXLabelProps {
  anchorX: SharedValue<number>;
  edgeY: number;
  position: "top" | "bottom";
  labelSide?: "in" | "out";
  canvasWidth: number;
  canvasHeight: number;
  label: DerivedValue<ChipLabel>;
  font: SkFont;
  fontSize: number;
  background: string;
  textColor: string;
}

export interface CrosshairYLabelProps {
  anchorPoint: SharedValue<{ x: number; y: number }>;
  edgeX: number;
  canvasWidth: number;
  canvasHeight: number;
  position: "left" | "right";
  labelSide?: "in" | "out";
  label: DerivedValue<ChipLabel>;
  font: SkFont;
  fontSize: number;
  background: string;
  textColor: string;
}
