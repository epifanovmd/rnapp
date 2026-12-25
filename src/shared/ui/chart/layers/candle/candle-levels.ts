import type { PointColumns } from "../../core/data/point-columns";

/** Свечи одного масштаба: на уровне `k` каждая объединяет `2^k` исходных. */
export interface CandleLevel {
  /** Центры свечей, домен X. */
  xs: Float64Array;
  opens: Float64Array;
  highs: Float64Array;
  lows: Float64Array;
  /** `NaN` — данных нет. */
  closes: Float64Array;
}

/** Меньше этого уровень не укрупняется. */
const MIN_LEVEL_LENGTH = 32;

/** Как старший таймфрейм: первое открытие, последнее закрытие, крайние тени. */
const mergePairs = (level: CandleLevel): CandleLevel => {
  const { xs, opens, highs, lows, closes } = level;
  const count = Math.ceil(xs.length / 2);
  const next: CandleLevel = {
    xs: new Float64Array(count),
    opens: new Float64Array(count),
    highs: new Float64Array(count),
    lows: new Float64Array(count),
    closes: new Float64Array(count),
  };

  for (let index = 0; index < count; index++) {
    const left = index * 2;
    const right = Math.min(left + 1, xs.length - 1);
    const first = Number.isNaN(closes[left]) ? right : left;
    const last = Number.isNaN(closes[right]) ? left : right;

    next.xs[index] = (xs[left] + xs[right]) / 2;
    next.opens[index] = opens[first];
    next.closes[index] = closes[last];
    next.highs[index] = Math.max(highs[first], highs[last]);
    next.lows[index] = Math.min(lows[first], lows[last]);
  }

  return next;
};

/** Уровни укрупнения; серия без цен свечей — пусто. */
export const buildCandleLevels = ({
  xs,
  ys,
  candles,
}: PointColumns): CandleLevel[] => {
  if (!candles) return [];

  const levels: CandleLevel[] = [{ xs, closes: ys, ...candles }];

  while (levels[levels.length - 1].xs.length > MIN_LEVEL_LENGTH * 2) {
    levels.push(mergePairs(levels[levels.length - 1]));
  }

  return levels;
};
