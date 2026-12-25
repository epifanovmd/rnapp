import { computeRangeStats } from "../range-stats";

const data = [10, 4, 7, 20].map(y => ({ y }));

describe("computeRangeStats", () => {
  it("сводка по диапазону, края включительно", () => {
    expect(computeRangeStats(data, 0, 2)).toEqual({
      left: 0,
      right: 2,
      delta: -3,
      deltaPct: -30,
      min: 4,
      max: 10,
      avg: 7,
    });
  });

  it("пустой диапазон или вне данных — null", () => {
    expect(computeRangeStats(data, 2, 2)).toBeNull();
    expect(computeRangeStats(data, -1, 2)).toBeNull();
    expect(computeRangeStats(data, 0, 4)).toBeNull();
  });

  it("разрывы не участвуют, Δ — между крайними значениями", () => {
    const gaps = [null, 10, null, 30, null].map(y => ({ y }));

    expect(computeRangeStats(gaps, 0, 4)).toMatchObject({
      delta: 20,
      min: 10,
      max: 30,
      avg: 20,
    });
    expect(computeRangeStats([{ y: null }, { y: null }], 0, 1)).toBeNull();
  });

  it("от нуля — без деления на ноль", () => {
    expect(computeRangeStats([{ y: 0 }, { y: 5 }], 0, 1)?.deltaPct).toBe(0);
  });
});
