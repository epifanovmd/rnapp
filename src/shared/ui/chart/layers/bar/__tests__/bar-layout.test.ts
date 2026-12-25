import { createLinearScale } from "../../../core/scale/linear-scale";
import { barRect } from "../bar-layout";

const Y = createLinearScale([0, 100], [200, 0]);

describe("barRect", () => {
  const xScale = createLinearScale([0, 10], [0, 400]);
  const frame = {
    level: 0,
    from: 0,
    to: 2,
    offset: -15,
    width: 30,
    band: 40,
  };
  const level = (ys: number[], bases?: number[]) => ({
    xs: Float64Array.of(0, 1, 2),
    ys: Float64Array.from(ys),
    bases: bases && Float64Array.from(bases),
  });

  it("вверх и вниз от базовой линии", () => {
    const bars = level([50, -10, 0]);
    const scale = createLinearScale([-50, 50], [200, 0]);

    expect(barRect(bars, 0, frame, xScale, scale, 100)).toEqual({
      x: -15,
      y: 0,
      width: 30,
      height: 100,
      up: true,
    });
    expect(barRect(bars, 1, frame, xScale, scale, 100)).toMatchObject({
      y: 100,
      height: 20,
      up: false,
    });
  });

  it("ноль и разрыв не рисуются", () => {
    const bars = level([0, NaN, 1]);

    expect(barRect(bars, 0, frame, xScale, Y, 200)).toBeNull();
    expect(barRect(bars, 1, frame, xScale, Y, 200)).toBeNull();
  });

  it("в стопке — от своего низа, а не от базовой линии", () => {
    expect(
      barRect(level([50, 0, 0], [25, 0, 0]), 0, frame, xScale, Y, 200),
    ).toMatchObject({ y: 100, height: 50 });
  });
});

describe("worklet", () => {
  it("объявлена как worklet", () => {
    expect(barRect.toString()).toMatch(/["']worklet["']/);
  });
});
