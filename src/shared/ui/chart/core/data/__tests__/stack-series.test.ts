import type { PointColumns } from "../point-columns";
import { packSeries } from "../series-columns";
import { stackColumns } from "../stack-series";

const columns = (ys: number[], xs = ys.map((_, index) => index)) => ({
  xs: Float64Array.from(xs),
  ys: Float64Array.from(ys),
});
const segments = ({ bases, ys }: PointColumns) =>
  Array.from(ys, (top, index) => [bases![index], top]);

describe("stackColumns", () => {
  it("каждая серия стоит на предыдущей", () => {
    const [a, b] = stackColumns([columns([1, 2]), columns([10, 20])], "normal");

    expect(segments(a)).toEqual([
      [0, 1],
      [0, 2],
    ]);
    expect(segments(b)).toEqual([
      [1, 11],
      [2, 22],
    ]);
  });

  it("отрицательные копятся вниз отдельно", () => {
    const [, b, c] = stackColumns(
      [columns([5]), columns([-3]), columns([-2])],
      "normal",
    );

    expect(segments(b)).toEqual([[0, -3]]);
    expect(segments(c)).toEqual([[-3, -5]]);
  });

  it("проценты: сумма стопки — 100", () => {
    const [a, b] = stackColumns([columns([1, 0]), columns([3, 0])], "percent");

    expect(segments(a)).toEqual([
      [0, 25],
      [0, 0],
    ]);
    expect(segments(b)[0]).toEqual([25, 100]);
  });

  it("разрыв остаётся разрывом и сумму не ломает", () => {
    const [a, b] = stackColumns([columns([NaN, 2]), columns([3, 4])], "normal");

    expect(a.ys[0]).toBeNaN();
    expect(segments(b)).toEqual([
      [0, 3],
      [2, 6],
    ]);
  });

  it("разные ряды X складываются по значению X, а не по индексу", () => {
    const [, b] = stackColumns(
      [columns([1, 2, 3], [10, 20, 30]), columns([5, 5], [20, 40])],
      "normal",
    );

    expect(segments(b)).toEqual([
      [2, 7],
      [0, 5],
    ]);
  });
});

describe("packSeries со stack", () => {
  const series = [
    { id: "a", color: "", stack: "s", data: [{ x: 0, y: 10 }] },
    { id: "b", color: "", stack: "s", data: [{ x: 0, y: 30 }] },
    { id: "c", color: "", data: [{ x: 0, y: 5 }] },
  ];

  it("экстент — по вершинам стопки, серия без stack не тронута", () => {
    const { columns: packed, extent } = packSeries(series);

    expect(extent).toMatchObject({ yMin: 0, yMax: 40 });
    expect(packed[2].levels[0].bases).toBeUndefined();
  });

  it("на всех уровнях низ серии — верх предыдущей: щелей нет", () => {
    const wave = (id: string, phase: number) => ({
      id,
      color: "",
      stack: "s",
      data: Array.from({ length: 3000 }, (_, x) => ({
        x,
        y: 10 + Math.sin(x * phase) * 5,
      })),
    });
    const [lower, upper] = packSeries([wave("a", 0.7), wave("b", 1.9)]).columns;

    expect(lower.levels.length).toBeGreaterThan(3);
    lower.levels.forEach((level, index) => {
      expect(upper.levels[index].xs).toEqual(level.xs);
      expect(upper.levels[index].bases).toEqual(level.ys);
    });
  });

  it("режимы кэшируются отдельно", () => {
    expect(packSeries(series, "percent").extent.yMax).toBe(100);
    expect(packSeries(series)).toBe(packSeries(series));
    expect(packSeries(series).extent.yMax).toBe(40);
  });
});
