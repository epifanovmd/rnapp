import {
  DerivedValue,
  SharedValue,
  useDerivedValue,
} from "react-native-reanimated";

import type { SeriesColumns } from "../data/series-columns";
import { sliceExtent, VisibleSlice, visibleSlice } from "../lod/lod";
import type { ViewRange } from "../viewport/viewport-math";

export interface SeriesSlice {
  id: string;
  /** Видимый срез выбранного уровня; `null` — данных нет. */
  slice: VisibleSlice | null;
}

export interface VisibleSlices {
  items: SeriesSlice[];
  /** Min/max Y видимых точек всех серий; `null` — точек нет. */
  extent: [number, number] | null;
}

/**
 * Видимые срезы серий для окна: на серию — не больше `maxPoints` точек
 * (уровень детализации по плотности), плюс экстент Y для авто-домена.
 */
export const useVisibleSlices = (
  seriesShared: SharedValue<SeriesColumns[]>,
  view: DerivedValue<ViewRange>,
  maxPoints: number,
): DerivedValue<VisibleSlices> =>
  useDerivedValue(() => {
    const { start, end } = view.value;
    const items: SeriesSlice[] = [];
    let min = Infinity;
    let max = -Infinity;

    for (const { id, levels } of seriesShared.value) {
      const slice = visibleSlice(levels, start, end, maxPoints);

      items.push({ id, slice });

      if (slice) {
        const extent = sliceExtent(levels[slice.level], slice, start, end);

        if (extent) {
          if (extent[0] < min) min = extent[0];
          if (extent[1] > max) max = extent[1];
        }
      }
    }

    return { items, extent: min <= max ? [min, max] : null };
  }, [seriesShared, view, maxPoints]);
