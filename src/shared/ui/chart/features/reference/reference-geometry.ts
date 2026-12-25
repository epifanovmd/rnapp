import {
  isInScaleRange,
  LinearScale,
  scaleToRange,
} from "../../core/scale/linear-scale";
import type { ChartPlotRect } from "../../core/types";

/** По какой оси отложено значение: `"y"` — линия горизонтальна, `"x"` — вертикальна. */
export type ReferenceAxis = "x" | "y";

/** Место подписи вдоль линии: у начала, посередине или у конца. */
export type ReferenceLabelPosition = "start" | "center" | "end";

export interface PixelRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface LabelSize {
  width: number;
  height: number;
}

/** Зазор подписи от линии и краёв области построения, px. */
const LABEL_OFFSET = 4;

/** Пиксель значения; `null` — за краем области построения. */
export const referencePixel = (
  scale: LinearScale,
  value: number,
): number | null => {
  "worklet";

  const pixel = scaleToRange(scale, value);

  return isInScaleRange(scale, pixel, 0.5) ? pixel : null;
};

/**
 * Прямоугольник зоны `[from, to]` в границах области построения; открытый
 * край — до края области. `null` — зона не видна.
 */
export const referenceBandRect = (
  axis: ReferenceAxis,
  scale: LinearScale,
  plot: ChartPlotRect,
  from?: number,
  to?: number,
): PixelRect | null => {
  "worklet";

  const start = from === undefined ? scale.r0 : scaleToRange(scale, from);
  const end = to === undefined ? scale.r1 : scaleToRange(scale, to);
  const lowEdge = axis === "x" ? plot.left : plot.top;
  const highEdge = axis === "x" ? plot.right : plot.bottom;
  const low = Math.max(Math.min(start, end), lowEdge);
  const high = Math.min(Math.max(start, end), highEdge);

  if (high <= low) {
    return null;
  }

  return axis === "x"
    ? { x: low, y: plot.top, width: high - low, height: plot.height }
    : { x: plot.left, y: low, width: plot.width, height: high - low };
};

const alignAlong = (
  position: ReferenceLabelPosition,
  start: number,
  end: number,
  size: number,
): number => {
  "worklet";

  if (position === "start") return start + LABEL_OFFSET;
  if (position === "end") return end - size - LABEL_OFFSET;

  return (start + end - size) / 2;
};

/** Левый верхний угол подписи зоны: внутри, у верхнего или левого края. */
export const bandLabelOrigin = (
  axis: ReferenceAxis,
  pixel: number,
  plot: ChartPlotRect,
  size: LabelSize,
  position: ReferenceLabelPosition,
): { x: number; y: number } => {
  "worklet";

  return axis === "y"
    ? {
        x: alignAlong(position, plot.left, plot.right, size.width),
        y: pixel + LABEL_OFFSET,
      }
    : {
        x: pixel + LABEL_OFFSET,
        y: alignAlong(position, plot.top, plot.bottom, size.height),
      };
};

/**
 * Левый верхний угол подписи линии: горизонтальной — над ней, вертикальной —
 * справа; где не помещается — с другой стороны.
 */
export const referenceLabelOrigin = (
  axis: ReferenceAxis,
  pixel: number,
  plot: ChartPlotRect,
  size: LabelSize,
  position: ReferenceLabelPosition,
): { x: number; y: number } => {
  "worklet";

  if (axis === "y") {
    const above = pixel - size.height - LABEL_OFFSET;

    return {
      x: alignAlong(position, plot.left, plot.right, size.width),
      y: above >= plot.top ? above : pixel + LABEL_OFFSET,
    };
  }

  const right = pixel + LABEL_OFFSET;

  return {
    x:
      right + size.width <= plot.right
        ? right
        : pixel - size.width - LABEL_OFFSET,
    y: alignAlong(position, plot.top, plot.bottom, size.height),
  };
};
