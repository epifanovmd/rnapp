import {
  isInScaleRange,
  LinearScale,
  scaleToRange,
} from "../../core/scale/linear-scale";
import type { AxisLabels } from "./useAxisLabels";

/** Позиция подписи: левый край базовой линии по пикселю деления и ширине текста. */
export type AxisLabelPlacer = (
  pixel: number,
  width: number,
) => { x: number; y: number };

export interface PlacedLabel {
  /** Индекс подписи в наборе. */
  index: number;
  x: number;
  y: number;
}

/** Подписи, чьи деления попали в окно, с позициями в пикселях. */
export const layoutAxisLabels = (
  labels: AxisLabels,
  scale: LinearScale,
  place: AxisLabelPlacer,
): PlacedLabel[] => {
  "worklet";

  const placed: PlacedLabel[] = [];

  for (let index = 0; index < labels.values.length; index++) {
    const pixel = scaleToRange(scale, labels.values[index]);

    if (isInScaleRange(scale, pixel, 0.5)) {
      const { x, y } = place(pixel, labels.widths[index]);

      placed.push({ index, x, y });
    }
  }

  return placed;
};
