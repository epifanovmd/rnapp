import { dropGaps, extendToValues, splitRuns } from "../split-runs";

const ys = Float64Array.of(NaN, 1, 2, NaN, NaN, 3, NaN);

describe("splitRuns", () => {
  it("отрезки между разрывами, края включительно", () => {
    expect(splitRuns(ys)).toEqual([
      { from: 1, to: 2 },
      { from: 5, to: 5 },
    ]);
  });

  it("без разрывов — один отрезок, без значений — ни одного", () => {
    expect(splitRuns(Float64Array.of(1, 2, 3))).toEqual([{ from: 0, to: 2 }]);
    expect(splitRuns(Float64Array.of(NaN, NaN))).toEqual([]);
    expect(splitRuns(new Float64Array(0))).toEqual([]);
  });
});

describe("dropGaps", () => {
  it("остаются только точки со значениями", () => {
    const points = dropGaps({ xs: Float64Array.of(0, 1, 2, 3, 4, 5, 6), ys });

    expect([...points.xs]).toEqual([1, 2, 5]);
    expect([...points.ys]).toEqual([1, 2, 3]);
  });
});

describe("extendToValues", () => {
  it("окно внутри разрыва расширяется до его краёв", () => {
    expect(extendToValues(ys, 3, 4)).toEqual({ from: 2, to: 5 });
  });

  it("края со значениями не двигаются", () => {
    expect(extendToValues(ys, 1, 5)).toEqual({ from: 1, to: 5 });
  });

  it("за край данных не выходит", () => {
    expect(extendToValues(ys, 0, 6)).toEqual({ from: 0, to: 6 });
  });
});

describe("worklet", () => {
  it("функции объявлены как worklet", () => {
    for (const fn of [splitRuns, dropGaps, extendToValues]) {
      expect(fn.toString()).toMatch(/["']worklet["']/);
    }
  });
});
