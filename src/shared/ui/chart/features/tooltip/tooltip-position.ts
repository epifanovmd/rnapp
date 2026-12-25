import type { ChartDimensions } from "../../core/types";
import type { TooltipPlacement, TooltipSide } from "./types";

export interface TooltipPlacementOptions {
  placement: TooltipPlacement;
  side: TooltipSide;
  /** Отступ от точки привязки, px. */
  offset: number;
}

const clamp = (value: number, min: number, max: number): number => {
  "worklet";

  return Math.min(Math.max(value, min), Math.max(min, max));
};

/** Левый верхний угол тултипа: у точки привязки или в углу, внутри графика. */
export const tooltipOrigin = (
  anchor: { x: number; y: number },
  size: { width: number; height: number },
  { width, height, padding }: ChartDimensions,
  { placement, side, offset }: TooltipPlacementOptions,
): { x: number; y: number } => {
  "worklet";

  const minX = padding.left;
  const minY = padding.top;
  const maxX = width - padding.right - size.width;
  const maxY = height - padding.bottom - size.height;

  if (placement === "top-left") return { x: minX, y: minY };
  if (placement === "top-right") return { x: Math.max(minX, maxX), y: minY };

  let x = anchor.x - size.width / 2;
  let y = anchor.y - size.height / 2;

  if (placement === "above-left") {
    const leftOfAnchor = anchor.x - size.width - offset;

    x = leftOfAnchor >= minX ? leftOfAnchor : anchor.x + offset;
    y = anchor.y - size.height - offset;
  } else if (side === "left") {
    x = anchor.x - size.width - offset;
  } else if (side === "right") {
    x = anchor.x + offset;
  } else if (side === "top") {
    y = anchor.y - size.height - offset;
  } else {
    y = anchor.y + offset;
  }

  return { x: clamp(x, minX, maxX), y: clamp(y, minY, maxY) };
};
