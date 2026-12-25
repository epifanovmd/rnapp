import {
  DerivedValue,
  useAnimatedReaction,
  useDerivedValue,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

import { createLinearScale, LinearScale } from "../scale/linear-scale";
import { includeInExtent, resolveAutoYDomain } from "../scale/y-domain";
import type { ChartPlotRect, ChartYAxisId, ChartYAxisOptions } from "../types";
import type { VisibleSlices } from "./useVisibleSlices";

/** Длительность анимации домена Y, мс. */
const Y_DOMAIN_DURATION = 200;

const NOTHING: number[] = [];

export interface YAxisScale {
  /** Шкала оси; домен анимируется к `domainTarget`. */
  scale: DerivedValue<LinearScale>;
  /** Целевой домен — без анимации; `null` — данных нет. */
  domainTarget: DerivedValue<[number, number] | null>;
}

/** Шкала одной оси Y по видимым точкам её серий. */
export const useYAxisScale = (
  axis: ChartYAxisId,
  slices: DerivedValue<VisibleSlices>,
  plot: ChartPlotRect,
  {
    domain,
    beginAtZero = false,
    include = NOTHING,
    nice = 5,
    paddingRatio = 0,
    reverse = false,
    animate = true,
  }: ChartYAxisOptions,
): YAxisScale => {
  const fixed = Array.isArray(domain) ? domain : undefined;
  const fixedMin = fixed?.[0];
  const fixedMax = fixed?.[1];
  const resolve = typeof domain === "function" ? domain : undefined;
  const includeMin = Math.min(...include);
  const includeMax = Math.max(...include);
  const niceTickCount = nice === false ? 0 : nice;

  const domainTarget = useDerivedValue<[number, number] | null>(() => {
    if (fixedMin !== undefined && fixedMax !== undefined) {
      return [fixedMin, fixedMax];
    }

    const visible = slices.value.extents[axis];

    if (!visible) {
      return null;
    }

    const extent = includeInExtent(visible, includeMin, includeMax);

    return resolve
      ? resolve(extent)
      : resolveAutoYDomain(extent, {
          beginAtZero,
          paddingRatio,
          niceTickCount,
        });
  }, [
    axis,
    fixedMin,
    fixedMax,
    slices,
    resolve,
    includeMin,
    includeMax,
    beginAtZero,
    paddingRatio,
    niceTickCount,
  ]);

  // Края — примитивами: пока домен тот же, прокрутка не пересчитывает шкалу,
  // сетку и подписи оси.
  const targetMin = useDerivedValue(
    () => domainTarget.value?.[0] ?? NaN,
    [domainTarget],
  );
  const targetMax = useDerivedValue(
    () => domainTarget.value?.[1] ?? NaN,
    [domainTarget],
  );

  const min = useSharedValue(NaN);
  const max = useSharedValue(NaN);

  useAnimatedReaction(
    () => ({ min: targetMin.value, max: targetMax.value }),
    next => {
      if (!Number.isFinite(next.min) || !Number.isFinite(next.max)) return;

      if (!animate || !Number.isFinite(min.value)) {
        min.value = next.min;
        max.value = next.max;

        return;
      }

      min.value = withTiming(next.min, { duration: Y_DOMAIN_DURATION });
      max.value = withTiming(next.max, { duration: Y_DOMAIN_DURATION });
    },
    [targetMin, targetMax, animate],
  );

  const from = reverse ? plot.top : plot.bottom;
  const to = reverse ? plot.bottom : plot.top;

  const scale = useDerivedValue(() => {
    const low = Number.isFinite(min.value) ? min.value : targetMin.value;
    const high = Number.isFinite(max.value) ? max.value : targetMax.value;

    return createLinearScale(
      Number.isFinite(low) && Number.isFinite(high) ? [low, high] : [0, 1],
      [from, to],
    );
  }, [targetMin, targetMax, min, max, from, to]);

  return { scale, domainTarget };
};
