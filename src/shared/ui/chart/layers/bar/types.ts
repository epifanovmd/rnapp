import type { ChartPoint, IChartSeries } from "../../core/types";
import type { BarColorResolver } from "./bar-colors";
import type { BarAggregate } from "./bar-levels";

export type { BarColorResolver } from "./bar-colors";
export type { BarAggregate } from "./bar-levels";

/** Подписи значений у столбцов. */
export interface BarValuesOptions {
  /** Текст подписи; по умолчанию — значение точки. */
  format?: (point: ChartPoint, series: IChartSeries) => string;
  color?: string;
  fontSize?: number;
  /** Передаётся в matchFont. */
  fontFamily?: string;
}

/** Нажатие по столбцу. */
export interface BarPressEvent {
  series: IChartSeries;
  /** Точка столбца; при отдалении — все точки, слитые в него. */
  points: ChartPoint[];
}

export interface BarLayerProps {
  /** Скрывает весь слой без размонтирования. */
  visible?: boolean;
  /** Какие серии рисовать столбцами; без него — все. */
  seriesIds?: string[];
  /** Фиксированная ширина столбца, px. По умолчанию — по шагу точек. */
  barWidth?: number;
  /** Уже этого столбцы не бывают: при отдалении соседние сливаются, px. По умолчанию 3. */
  minBarWidth?: number;
  /** px. По умолчанию 48. */
  maxBarWidth?: number;
  /** Просвет между точками X — доля шага, 0–1. По умолчанию 0.3. */
  gap?: number;
  /** Просвет между столбцами разных серий одной точки X, px. По умолчанию 2. */
  groupGap?: number;
  /** Скругление края, дальнего от базовой линии, px. По умолчанию 3. */
  radius?: number;
  /** Значение, от которого растут столбцы (по умолчанию — 0 в пределах домена). */
  baseline?: number;
  /** 0–1. */
  opacity?: number;
  /** Градиент по высоте графика: от цвета столбца к его прозрачности `gradientTo`, 0–1. */
  gradientTo?: number;
  /** Цвет отрицательных столбцов. */
  negativeColor?: string;
  /** Цвет отдельных столбцов; считается при смене данных. Функция — мемоизированная. */
  getColor?: BarColorResolver;
  /** Прозрачность остальных столбцов, пока выбран один; 1 — без выделения. По умолчанию 0.4. */
  inactiveOpacity?: number;
  /** Чем заменяются слитые столбцы. В стопке — всегда среднее. По умолчанию `"max"`. */
  aggregate?: BarAggregate;
  /** Нажатие по столбцу. Вне стопки — по всей высоте над ним и под ним. */
  onBarPress?: (event: BarPressEvent) => void;
  /** Подписи значений — где помещаются. Объект — мемоизированный. */
  showValues?: boolean | BarValuesOptions;
}
