import type { IChartSeries } from "../../types";
import { EMPTY_EXTENT, packPoints } from "../point-columns";
import { packSeries } from "../series-columns";

const createSeries = (id: string, ys: number[]): IChartSeries => ({
  id,
  color: "#000",
  data: ys.map((y, x) => ({ x, y })),
});

describe("packPoints", () => {
  it("точки — в колонки, экстент — по обеим осям", () => {
    const { columns, extent } = packPoints([
      { x: 10, y: 5 },
      { x: 20, y: -3 },
      { x: 30, y: 8 },
    ]);

    expect([...columns.xs]).toEqual([10, 20, 30]);
    expect([...columns.ys]).toEqual([5, -3, 8]);
    expect(extent).toEqual({ xMin: 10, xMax: 30, yMin: -3, yMax: 8 });
  });

  it("разрыв — NaN, экстент его не видит", () => {
    const { columns, extent } = packPoints([
      { x: 0, y: null },
      { x: 1, y: 5 },
      { x: 2, y: null },
    ]);

    expect([...columns.ys]).toEqual([NaN, 5, NaN]);
    expect(extent).toEqual({ xMin: 0, xMax: 2, yMin: 5, yMax: 5 });
  });

  it("диапазон: низ — в bases и в экстенте", () => {
    const { columns, extent } = packPoints([
      { x: 0, y: 8, low: 2 },
      { x: 1, y: 5 },
      { x: 2, y: null, low: 1 },
    ]);

    expect([...columns.bases!]).toEqual([2, 5, NaN]);
    expect(extent).toMatchObject({ yMin: 2, yMax: 8 });
  });

  it("без точек — пустой экстент", () => {
    expect(packPoints([]).extent).toEqual(EMPTY_EXTENT);
  });
});

describe("packSeries", () => {
  it("общий экстент серий", () => {
    const { columns, extent } = packSeries([
      createSeries("a", [1, 2]),
      createSeries("b", [-5, 0, 9]),
    ]);

    expect(columns.map(item => item.id)).toEqual(["a", "b"]);
    expect(extent).toEqual({ xMin: 0, xMax: 2, yMin: -5, yMax: 9 });
  });

  it("экстент каждой оси Y — отдельно", () => {
    const { columns, axisExtents } = packSeries([
      createSeries("a", [100, 200]),
      { ...createSeries("b", [1, 3]), yAxis: "right" },
    ]);

    expect(columns.map(item => item.yAxis)).toEqual(["left", "right"]);
    expect(axisExtents.left).toMatchObject({ yMin: 100, yMax: 200 });
    expect(axisExtents.right).toMatchObject({ yMin: 1, yMax: 3 });
  });

  it("те же data — те же уровни: повторный вызов и смена цвета без пересборки", () => {
    const series = createSeries("a", [1, 2, 3]);
    const first = packSeries([series]).columns[0].levels;

    expect(packSeries([series]).columns[0].levels).toBe(first);
    expect(packSeries([{ ...series, color: "#FFF" }]).columns[0].levels).toBe(
      first,
    );
  });

  it("новый массив data — новые уровни", () => {
    const series = createSeries("a", [1, 2, 3]);
    const next = { ...series, data: [...series.data, { x: 3, y: 4 }] };

    expect(packSeries([next]).columns[0].levels[0].xs).toHaveLength(4);
    expect(packSeries([series]).columns[0].levels[0].xs).toHaveLength(3);
  });
});
