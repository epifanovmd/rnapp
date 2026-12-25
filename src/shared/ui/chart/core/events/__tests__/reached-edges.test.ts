import { reachedEdges } from "../reached-edges";

const LIMITS = { min: 0, max: 1000 };

describe("reachedEdges", () => {
  it("срабатывает заранее — за долю ширины окна", () => {
    expect(reachedEdges({ start: 51, end: 151 }, LIMITS, 0.5)).toEqual({
      start: false,
      end: false,
    });
    expect(reachedEdges({ start: 50, end: 150 }, LIMITS, 0.5)).toEqual({
      start: true,
      end: false,
    });
    expect(reachedEdges({ start: 900, end: 1000 }, LIMITS, 0.5)).toMatchObject({
      end: true,
    });
  });

  it("догруженная история отодвигает край — можно сработать снова", () => {
    expect(
      reachedEdges({ start: 0, end: 100 }, { min: -500, max: 1000 }, 0.5),
    ).toMatchObject({ start: false });
  });

  it("окна или данных нет — null", () => {
    expect(reachedEdges({ start: NaN, end: NaN }, LIMITS, 0.5)).toBeNull();
    expect(
      reachedEdges({ start: 0, end: 1 }, { min: NaN, max: NaN }, 0.5),
    ).toBeNull();
  });

  it("объявлен как worklet", () => {
    expect(reachedEdges.toString()).toMatch(/["']worklet["']/);
  });
});
