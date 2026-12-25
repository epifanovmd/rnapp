import type { ViewLimits, ViewRange } from "../viewport/viewport-math";
import { isRangeValid } from "../viewport/viewport-math";

/** К каким краям данных подошло окно. */
export interface ReachedEdges {
  start: boolean;
  end: boolean;
}

/**
 * Окно ближе `threshold` своей ширины от края данных; `null` — окна или
 * данных ещё нет.
 */
export const reachedEdges = (
  range: ViewRange,
  limits: Pick<ViewLimits, "min" | "max">,
  threshold: number,
): ReachedEdges | null => {
  "worklet";

  if (!isRangeValid(range) || !(limits.max > limits.min)) {
    return null;
  }

  const distance = (range.end - range.start) * threshold;

  return {
    start: range.start - limits.min <= distance,
    end: limits.max - range.end <= distance,
  };
};
