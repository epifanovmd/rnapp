import { DerivedValue, useDerivedValue } from "react-native-reanimated";

import { useChartSeries } from "../context";
import {
  buildChunkPath,
  ChunkPath,
  ChunkPathOptions,
} from "../path/build-path";
import {
  decodePathChunk,
  encodePathChunk,
  resolvePathChunk,
} from "../path/path-chunk";

/**
 * Путь серии вокруг видимого окна в долях участка. Пересобирается, только
 * когда окно выходит за участок, меняется уровень детализации или данные;
 * на кадр прокрутки, зума и анимации Y остаётся `projectLine`/`projectArea`.
 */
export const useSeriesPath = (
  seriesId: string,
  { curve, connectGaps }: ChunkPathOptions,
): DerivedValue<ChunkPath | null> => {
  const { seriesShared, slices } = useChartSeries();

  const chunkKey = useDerivedValue(() => {
    const slice = slices.value.items.find(item => item.id === seriesId)?.slice;
    const levels = seriesShared.value.find(
      item => item.id === seriesId,
    )?.levels;
    const columns = slice && levels?.[slice.level];

    return slice && columns
      ? encodePathChunk(resolvePathChunk(slice, columns.xs.length))
      : "";
  }, [slices, seriesShared, seriesId]);

  return useDerivedValue(() => {
    const chunk = decodePathChunk(chunkKey.value);
    const levels = seriesShared.value.find(
      item => item.id === seriesId,
    )?.levels;
    const columns = chunk && levels?.[chunk.level];

    return chunk && columns
      ? buildChunkPath(columns, chunk, { curve, connectGaps })
      : null;
  }, [chunkKey, seriesShared, seriesId, curve, connectGaps]);
};
