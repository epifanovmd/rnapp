import { createLinearScale } from "../../../core/scale/linear-scale";
import { visiblePoints } from "../line-points";

const columns = {
  xs: Float64Array.of(0, 1, 2, 3, 4),
  ys: Float64Array.of(0, 10, NaN, 30, 40),
};
const xScale = createLinearScale([1, 4], [0, 90]);
const yScale = createLinearScale([0, 40], [40, 0]);
const slice = { level: 0, from: 0, to: 4 };

describe("visiblePoints", () => {
  it("точки окна без разрывов и без соседей за краем", () => {
    expect(visiblePoints(columns, slice, xScale, yScale, 12)).toEqual([
      { x: 0, y: 30 },
      { x: 60, y: 10 },
      { x: 90, y: 0 },
    ]);
  });

  it("тесно или данные прорежены — пусто", () => {
    expect(visiblePoints(columns, slice, xScale, yScale, 31)).toEqual([]);
    expect(
      visiblePoints(columns, { ...slice, level: 1 }, xScale, yScale, 12),
    ).toEqual([]);
  });

  it("объявлена как worklet", () => {
    expect(visiblePoints.toString()).toMatch(/["']worklet["']/);
  });
});
