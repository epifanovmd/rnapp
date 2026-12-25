import { computeTrendDirection } from "../compute-trend-direction";

describe("computeTrendDirection", () => {
  it("previous и first", () => {
    expect(computeTrendDirection([5, 1, 3], "previous")).toBe("up");
    expect(computeTrendDirection([5, 1, 3], "first")).toBe("down");
    expect(computeTrendDirection([5, 5], "previous")).toBe("flat");
  });

  it("скользящее среднее", () => {
    expect(computeTrendDirection([1, 1, 1, 2, 2, 2], "sma-3")).toBe("up");
    expect(computeTrendDirection([1, 1, 1, 2, 2], "sma-3")).toBeNull();
  });

  it("разрывы пропускаются", () => {
    expect(computeTrendDirection([NaN, 1, NaN, 4, NaN], "previous")).toBe("up");
    expect(computeTrendDirection([NaN, 9, NaN, 4, NaN], "first")).toBe("down");
    expect(computeTrendDirection([NaN, 4, NaN], "previous")).toBeNull();
  });
});
