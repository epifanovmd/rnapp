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

/** Ближе этого подписи считаются наложенными, px. */
const MIN_LABEL_GAP = 6;

/**
 * Через сколько делений ставить подпись, чтобы соседние не накладывались.
 * `sizes` — размер подписей вдоль оси.
 */
export const labelStride = (
  values: number[],
  sizes: number[],
  scale: LinearScale,
): number => {
  "worklet";

  if (values.length < 2) return 1;

  let spacing = Infinity;
  let size = 0;

  for (let index = 0; index < values.length; index++) {
    if (sizes[index] > size) size = sizes[index];
    if (index > 0) {
      spacing = Math.min(
        spacing,
        Math.abs(
          scaleToRange(scale, values[index]) -
            scaleToRange(scale, values[index - 1]),
        ),
      );
    }
  }

  return spacing > 0
    ? Math.max(Math.ceil((size + MIN_LABEL_GAP) / spacing), 1)
    : 1;
};

/**
 * Подписи, чьи деления попали в окно, с позициями в пикселях. `stride` > 1 —
 * через одну и реже; какие именно — зависит от значения деления, а не от
 * места в окне, поэтому при прокрутке подписи не мигают.
 */
export const layoutAxisLabels = (
  labels: AxisLabels,
  scale: LinearScale,
  place: AxisLabelPlacer,
  stride = 1,
): PlacedLabel[] => {
  "worklet";

  const { values, widths } = labels;
  const step = values.length > 1 ? values[1] - values[0] : 1;
  const placed: PlacedLabel[] = [];

  for (let index = 0; index < values.length; index++) {
    if (stride > 1 && Math.round(values[index] / step) % stride !== 0) continue;

    const pixel = scaleToRange(scale, values[index]);

    if (isInScaleRange(scale, pixel, 0.5)) {
      const { x, y } = place(pixel, widths[index]);

      placed.push({ index, x, y });
    }
  }

  return placed;
};
