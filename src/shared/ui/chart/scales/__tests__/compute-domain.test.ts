import { computeDomain, resolveDomain } from "../compute-domain";

describe("resolveDomain", () => {
  it("пустой экстент — [0, 1]", () => {
    expect(resolveDomain(Infinity, -Infinity)).toEqual([0, 1]);
  });

  it("одно значение — с запасом в единицу", () => {
    expect(resolveDomain(5, 5)).toEqual([4, 6]);
  });

  it("ноль и запас по краям", () => {
    expect(resolveDomain(10, 20, { beginAtZero: true })).toEqual([0, 20]);
    expect(resolveDomain(0, 10, { paddingRatio: 0.1 })).toEqual([-1, 11]);
  });
});

describe("computeDomain", () => {
  it("экстент всех серий по оси", () => {
    const series = [
      { id: "a", color: "", data: [{ x: 1, y: 9 }] },
      { id: "b", color: "", data: [{ x: 4, y: -2 }] },
    ];

    expect(computeDomain(series, "x")).toEqual([1, 4]);
    expect(computeDomain(series, "y")).toEqual([-2, 9]);
  });
});
