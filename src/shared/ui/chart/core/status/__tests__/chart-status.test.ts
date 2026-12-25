import { resolveChartStatus } from "../chart-status";

const full = [
  {
    id: "a",
    color: "",
    data: [
      { x: 0, y: null },
      { x: 1, y: 0 },
    ],
  },
];
const gaps = [{ id: "a", color: "", data: [{ x: 0, y: null }] }];

describe("resolveChartStatus", () => {
  it("без данных — загрузка или пусто; одни разрывы — тоже пусто", () => {
    expect(resolveChartStatus([], true)).toBe("loading");
    expect(resolveChartStatus([], false)).toBe("empty");
    expect(resolveChartStatus(gaps, false)).toBe("empty");
  });

  it("с данными график остаётся и при загрузке; ноль — это данные", () => {
    expect(resolveChartStatus(full, false)).toBe("ready");
    expect(resolveChartStatus(full, true)).toBe("refreshing");
  });
});
