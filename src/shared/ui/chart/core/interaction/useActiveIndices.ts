import { useMemo } from "react";
import {
  DerivedValue,
  SharedValue,
  useDerivedValue,
} from "react-native-reanimated";

import type { SeriesColumns } from "../data/series-columns";
import { nearestIndexX } from "../lod/lod";
import { LinearScale, scaleToDomain } from "../scale/linear-scale";

/** Результат useActiveIndices — производное значение с индексами. */
export interface ActiveIndices {
  indices: DerivedValue<number[]>;
}

/** Индексы точек, ближайших по X к касанию, для каждой серии. */
export const useActiveIndices = (
  seriesShared: SharedValue<SeriesColumns[]>,
  seriesCount: number,
  xScale: DerivedValue<LinearScale>,
  touchX: SharedValue<number>,
  isActive: SharedValue<boolean>,
): ActiveIndices => {
  // Одна ссылка без касания: прокрутка окна не будит перекрестие и тултип.
  const inactive = useMemo<number[]>(
    () => new Array(seriesCount).fill(-1),
    [seriesCount],
  );
  const indices = useDerivedValue(() => {
    if (!isActive.value) {
      return inactive;
    }

    const targetX = scaleToDomain(xScale.value, touchX.value);

    return seriesShared.value.map(item =>
      nearestIndexX(item.levels[0].xs, targetX),
    );
  }, [inactive, seriesShared, xScale, touchX, isActive]);

  return { indices };
};
