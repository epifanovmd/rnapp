import { createLinearScale } from "../../../core/scale/linear-scale";
import { findBarAt } from "../find-bar-at";

const input = {
  level: { xs: Float64Array.of(0, 1, 2), ys: Float64Array.of(50, NaN, 80) },
  frame: { level: 0, from: 0, to: 2, offset: -20, width: 18, band: 50 },
  xScale: createLinearScale([0, 2], [50, 150]),
  yScale: createLinearScale([0, 100], [100, 0]),
  baselineY: 100,
};

describe("findBarAt", () => {
  it("по ширине столбца, на любой высоте", () => {
    expect(findBarAt(input, 35, 5)).toBe(0);
    expect(findBarAt(input, 140, 90)).toBe(2);
  });

  it("между столбцами и на разрыве — мимо", () => {
    expect(findBarAt(input, 60, 90)).toBe(-1);
    expect(findBarAt(input, 90, 90)).toBe(-1);
  });

  it("в стопке — только по своему отрезку", () => {
    const stacked = {
      ...input,
      level: { ...input.level, bases: Float64Array.of(20, 0, 0) },
    };

    expect(findBarAt(stacked, 35, 60)).toBe(0);
    expect(findBarAt(stacked, 35, 90)).toBe(-1);
  });

  it("слитый столбец — первая из его точек", () => {
    expect(
      findBarAt({ ...input, frame: { ...input.frame, level: 3 } }, 140, 90),
    ).toBe(16);
  });

  it("объявлена как worklet", () => {
    expect(findBarAt.toString()).toMatch(/["']worklet["']/);
  });
});
