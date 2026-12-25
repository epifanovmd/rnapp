import { SharedValue, useAnimatedReaction } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import type { ChartViewport } from "../viewport/useChartViewport";
import type { ViewRange } from "../viewport/viewport-math";
import { reachedEdges } from "./reached-edges";

export interface ChartViewportEvents {
  /** Прокрутка пальцем началась. */
  onPanStart?: (range: ViewRange) => void;
  /** Прокрутка закончилась, включая инерцию. */
  onPanEnd?: (range: ViewRange) => void;
  /** Зум двумя пальцами начался. */
  onZoomStart?: (range: ViewRange) => void;
  onZoomEnd?: (range: ViewRange) => void;
  /**
   * Окно подошло к началу данных — пора догрузить историю. Повторно — после
   * того, как отойдёт или данные дополнятся; при первом показе не вызывается.
   */
  onReachStart?: () => void;
  /** Окно подошло к концу данных. */
  onReachEnd?: () => void;
  /** За сколько до края срабатывать — доля ширины окна. По умолчанию 0.5. */
  reachThreshold?: number;
}

/** Начало и конец жеста `active` — колбэками с текущим окном. */
const useGestureEvents = (
  active: SharedValue<boolean>,
  range: () => ViewRange,
  onStart?: (range: ViewRange) => void,
  onEnd?: (range: ViewRange) => void,
): void => {
  useAnimatedReaction(
    () => active.value,
    (next, previous) => {
      if (previous === null || next === previous) return;

      const callback = next ? onStart : onEnd;

      if (callback) scheduleOnRN(callback, range());
    },
    [active, range, onStart, onEnd],
  );
};

/** События окна просмотра. */
export const useViewportEvents = (
  viewport: ChartViewport,
  gestures: { pan: SharedValue<boolean>; pinch: SharedValue<boolean> },
  {
    onPanStart,
    onPanEnd,
    onZoomStart,
    onZoomEnd,
    onReachStart,
    onReachEnd,
    reachThreshold = 0.5,
  }: ChartViewportEvents,
): void => {
  const { start, end, boundsMin, boundsMax, worklets } = viewport;
  const { range } = worklets;

  useGestureEvents(gestures.pan, range, onPanStart, onPanEnd);
  useGestureEvents(gestures.pinch, range, onZoomStart, onZoomEnd);

  const watchesEdges = !!onReachStart || !!onReachEnd;

  useAnimatedReaction(
    () =>
      watchesEdges
        ? reachedEdges(
            { start: start.value, end: end.value },
            { min: boundsMin.value, max: boundsMax.value },
            reachThreshold,
          )
        : null,
    (next, previous) => {
      if (!next || !previous) return;
      if (next.start && !previous.start && onReachStart) {
        scheduleOnRN(onReachStart);
      }
      if (next.end && !previous.end && onReachEnd) scheduleOnRN(onReachEnd);
    },
    [
      watchesEdges,
      start,
      end,
      boundsMin,
      boundsMax,
      reachThreshold,
      onReachStart,
      onReachEnd,
    ],
  );
};
