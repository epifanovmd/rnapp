import { packPoints } from "../../../core/data/point-columns";
import { buildLodLevels, sliceExtent } from "../../../core/lod/lod";
import { createLinearScale } from "../../../core/scale/linear-scale";
import type { ChartDatum } from "../../../core/types";
import { candleShape, CandleVariant } from "../candle-layout";
import { buildCandleLevels } from "../candle-levels";

const candle = (
  x: number,
  open: number,
  high: number,
  low: number,
  y: number | null,
): ChartDatum => ({ x, open, high, low, y });

describe("packPoints со свечами", () => {
  it("экстент — по теням, а не по закрытию; диапазоном не считается", () => {
    const { columns, extent } = packPoints([
      candle(0, 10, 20, 5, 12),
      candle(1, 12, 14, 1, 13),
    ]);

    expect(extent).toMatchObject({ yMin: 1, yMax: 20 });
    expect(columns.bases).toBeUndefined();
    expect([...columns.candles!.opens]).toEqual([10, 12]);
  });

  it("недостающие цены — по закрытию; разрыв — NaN", () => {
    const { candles } = packPoints([
      candle(0, 1, 1, 1, 1),
      { x: 1, y: 7 },
      candle(2, 5, 9, 3, null),
    ]).columns;

    expect([candles!.opens[1], candles!.highs[1], candles!.lows[1]]).toEqual([
      7, 7, 7,
    ]);
    expect(candles!.highs[2]).toBeNaN();
  });

  it("тень видна в домене на всех уровнях", () => {
    const data = Array.from({ length: 2000 }, (_, x) =>
      candle(x, 10, x === 777 ? 99 : 12, x === 500 ? -9 : 8, 11),
    );

    for (const level of buildLodLevels(packPoints(data).columns)) {
      const slice = { level: 0, from: 0, to: level.xs.length - 1 };

      expect(sliceExtent(level, slice, 0, 1999)).toEqual([-9, 99]);
    }
  });
});

describe("buildCandleLevels", () => {
  it("слитая свеча — как старший таймфрейм", () => {
    const data = Array.from({ length: 128 }, (_, x) =>
      candle(x, x, x + 5, x - 3, x + 1),
    );
    const [, merged] = buildCandleLevels(packPoints(data).columns);

    expect(merged.xs[0]).toBe(0.5);
    expect(merged.opens[0]).toBe(0);
    expect(merged.closes[0]).toBe(2);
    expect(merged.highs[0]).toBe(6);
    expect(merged.lows[0]).toBe(-3);
  });

  it("разрыв не портит соседнюю; серия без свечей — пусто", () => {
    const data = Array.from({ length: 128 }, (_, x) =>
      candle(x, 1, 3, 0, x === 0 ? null : 2),
    );
    const [, merged] = buildCandleLevels(packPoints(data).columns);

    expect([merged.opens[0], merged.closes[0]]).toEqual([1, 2]);
    expect(buildCandleLevels(packPoints([{ x: 0, y: 1 }]).columns)).toEqual([]);
  });
});

describe("candleShape", () => {
  const X = createLinearScale([0, 10], [0, 100]);
  const Y = createLinearScale([0, 100], [100, 0]);
  const frame = { level: 0, from: 0, to: 0, offset: -5, width: 10, band: 12 };
  const shape = (
    [open, high, low, close]: number[],
    variant: CandleVariant = "candle",
  ) =>
    candleShape(
      buildCandleLevels(
        packPoints([candle(5, open, high, low, close)]).columns,
      )[0],
      0,
      frame,
      X,
      Y,
      variant,
      2,
    )!;

  it("тело между открытием и закрытием, тени — до крайних цен", () => {
    const { isUp, rects } = shape([40, 80, 20, 60]);

    expect(isUp).toBe(true);
    expect(rects).toEqual([
      { x: 49, y: 20, width: 2, height: 20 },
      { x: 45, y: 40, width: 10, height: 20 },
      { x: 49, y: 60, width: 2, height: 20 },
    ]);
    expect(shape([60, 80, 20, 40]).isUp).toBe(false);
  });

  it("без движения — видимая черта, без лишних теней", () => {
    const { rects } = shape([50, 50, 50, 50]);

    expect(rects).toEqual([{ x: 45, y: 49.5, width: 10, height: 1 }]);
  });

  it("контурная: вырез только у растущей и только если помещается", () => {
    expect(shape([40, 80, 20, 60], "hollow").hole).toEqual({
      x: 47,
      y: 42,
      width: 6,
      height: 16,
    });
    expect(shape([60, 80, 20, 40], "hollow").hole).toBeNull();
    expect(shape([40, 80, 20, 42], "hollow").hole).toBeNull();
  });

  it("ohlc: открытие слева, закрытие справа", () => {
    const [, open, close] = shape([40, 80, 20, 60], "ohlc").rects;

    expect(open).toMatchObject({ x: 45, y: 59 });
    expect(close).toMatchObject({ x: 50, y: 39 });
  });

  it("объявлена как worklet", () => {
    expect(candleShape.toString()).toMatch(/["']worklet["']/);
  });
});
