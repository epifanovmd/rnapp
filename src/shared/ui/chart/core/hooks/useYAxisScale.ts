import {
  DerivedValue,
  useAnimatedReaction,
  useDerivedValue,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

import {
  alignDivisions,
  AxisDivisions,
  niceDivisions,
} from "../scale/axis-divisions";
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
  /** «Круглые» интервалы целевого домена; `null` — домен не округляется. */
  divisions: DerivedValue<AxisDivisions | null>;
  /** Число интервалов; 0 — домен не округляется. */
  divisionCount: DerivedValue<number>;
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
  /** Число интервалов другой оси, под которое подстраивается эта. */
  alignTo?: DerivedValue<number>,
): YAxisScale => {
  const fixed = Array.isArray(domain) ? domain : undefined;
  const fixedMin = fixed?.[0];
  const fixedMax = fixed?.[1];
  const resolve = typeof domain === "function" ? domain : undefined;
  const includeMin = Math.min(...include);
  const includeMax = Math.max(...include);
  const niceTickCount = nice === false ? 0 : nice;

  const target = useDerivedValue<AxisDivisions | null>(() => {
    if (fixedMin !== undefined && fixedMax !== undefined) {
      return { min: fixedMin, max: fixedMax, count: 0 };
    }

    const visible = slices.value.extents[axis];

    if (!visible) {
      return null;
    }

    const extent = includeInExtent(visible, includeMin, includeMax);
    const [low, high] = resolve
      ? resolve(extent)
      : resolveAutoYDomain(extent, { beginAtZero, paddingRatio });
    const alignCount = alignTo ? alignTo.value : 0;
    const divisions =
      resolve || niceTickCount <= 0
        ? null
        : alignCount > 0
          ? alignDivisions(low, high, alignCount)
          : niceDivisions(low, high, niceTickCount);

    return divisions ?? { min: low, max: high, count: 0 };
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
    alignTo,
  ]);

  // Края — примитивами: пока домен тот же, прокрутка не пересчитывает шкалу,
  // сетку и подписи оси.
  const targetMin = useDerivedValue(() => target.value?.min ?? NaN, [target]);
  const targetMax = useDerivedValue(() => target.value?.max ?? NaN, [target]);

  const divisionCount = useDerivedValue(
    () => target.value?.count ?? 0,
    [target],
  );

  const domainTarget = useDerivedValue<[number, number] | null>(
    () =>
      Number.isFinite(targetMin.value) && Number.isFinite(targetMax.value)
        ? [targetMin.value, targetMax.value]
        : null,
    [targetMin, targetMax],
  );
  const divisions = useDerivedValue<AxisDivisions | null>(
    () =>
      divisionCount.value > 0
        ? {
            min: targetMin.value,
            max: targetMax.value,
            count: divisionCount.value,
          }
        : null,
    [targetMin, targetMax, divisionCount],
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

  return { scale, domainTarget, divisions, divisionCount };
};
