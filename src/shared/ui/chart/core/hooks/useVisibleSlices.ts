import {
  DerivedValue,
  SharedValue,
  useDerivedValue,
} from "react-native-reanimated";

import type { SeriesColumns } from "../data/series-columns";
import { sliceExtent, VisibleSlice, visibleSlice } from "../lod/lod";
import type { ChartYAxisId } from "../types";
import type { ViewRange } from "../viewport/viewport-math";

export interface SeriesSlice {
  id: string;
  /** Видимый срез выбранного уровня; `null` — данных нет. */
  slice: VisibleSlice | null;
}

export interface VisibleSlices {
  items: SeriesSlice[];
  /** Min/max Y видимых точек по осям; `null` — точек нет. */
  extents: Record<ChartYAxisId, [number, number] | null>;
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
    const extents: VisibleSlices["extents"] = { left: null, right: null };

    for (const { id, yAxis, levels } of seriesShared.value) {
      const slice = visibleSlice(levels, start, end, maxPoints);

      items.push({ id, slice });

      if (slice) {
        const extent = sliceExtent(levels[slice.level], slice, start, end);

        if (extent) {
          const total = extents[yAxis];

          extents[yAxis] = total
            ? [Math.min(total[0], extent[0]), Math.max(total[1], extent[1])]
            : extent;
        }
      }
    }

    return { items, extents };
  }, [seriesShared, view, maxPoints]);
