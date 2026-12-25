import type { LineDashType } from "../../core";

/** Кружки на точках данных. */
export interface LinePointsStyle {
  /** px. По умолчанию 3. */
  radius?: number;
  /** По умолчанию — цвет линии. */
  color?: string;
  /** Обводка; без цвета не рисуется. */
  borderColor?: string;
  /** px. По умолчанию 1.5. */
  borderWidth?: number;
  /** Ближе этого кружки не рисуются, px. По умолчанию 12. */
  minSpacing?: number;
}

/** Вид отрезков, соединяющих края разрыва. */
export interface LineGapStyle {
  /** По умолчанию — цвет линии серии. */
  color?: string;
  /** px. По умолчанию — толщина линии. */
  strokeWidth?: number;
  /** 0–1. По умолчанию 0.5. */
  opacity?: number;
  /** По умолчанию `"dashed"`. */
  lineType?: LineDashType;
  /** Свой паттерн штрихов (px) вместо `lineType`. */
  dashArray?: number[];
}
