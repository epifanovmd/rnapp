import type { LineDashType } from "../../core";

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
