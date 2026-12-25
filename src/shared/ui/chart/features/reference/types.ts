import type { ChartYAxisId } from "../../core/types";
import type { LineDashType } from "../../core/utils/dash-pattern";
import type {
  ReferenceAxis,
  ReferenceLabelPosition,
} from "./reference-geometry";

export type {
  ReferenceAxis,
  ReferenceLabelPosition,
} from "./reference-geometry";

/** Подпись пороговой линии или зоны. */
export interface ReferenceLabelProps {
  /** Текст; без него подписи нет. */
  label?: string;
  /** Место вдоль линии. По умолчанию `"start"`. */
  labelPosition?: ReferenceLabelPosition;
  /** По умолчанию — `color`. */
  labelTextColor?: string;
  /** Фон чипа; без него — только текст. */
  labelBackground?: string;
  labelFontSize?: number;
  /** Передаётся в matchFont. */
  labelFontFamily?: string;
}

interface ReferenceBaseProps extends ReferenceLabelProps {
  /** Скрывает весь слой без размонтирования. */
  visible?: boolean;
  /** По какой оси отложены значения. По умолчанию `"y"`. */
  axis?: ReferenceAxis;
  /** По какой оси Y, если `axis="y"`. По умолчанию `"left"`. */
  yAxis?: ChartYAxisId;
  color?: string;
}

export interface ReferenceLineLayerProps extends ReferenceBaseProps {
  /** Значение оси. Чтобы оно всегда было видно по Y — `Chart.yInclude`. */
  value: number;
  /** px */
  strokeWidth?: number;
  lineType?: LineDashType;
  /** Свой паттерн штрихов (px) вместо `lineType`. */
  dashArray?: number[];
}

export interface ReferenceBandLayerProps extends ReferenceBaseProps {
  /** Начало зоны; не задано — от края графика. */
  from?: number;
  /** Конец зоны; не задан — до края графика. */
  to?: number;
  /** 0–1. По умолчанию 0.12. */
  opacity?: number;
  /** Градиент от `from` к `to` вместо сплошного `color`. */
  gradientColors?: [string, string];
}
