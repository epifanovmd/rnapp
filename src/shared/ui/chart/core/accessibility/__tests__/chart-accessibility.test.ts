import type { IChartSeries } from "../../types";
import { describePoint, describeSeries } from "../describe-points";
import { nextPointStop, resolvePointStops } from "../point-stops";

const data = Array.from({ length: 1000 }, (_, x) => ({ x: x * 10, y: x }));

describe("resolvePointStops", () => {
  it("точки окна, края включительно", () => {
    expect(resolvePointStops(data, 100, 200)).toEqual({
      from: 10,
      to: 20,
      step: 1,
    });
    expect(resolvePointStops(data, 101, 199)).toMatchObject({
      from: 11,
      to: 19,
    });
  });

  it("на больших данных весь график проходится за 20 остановок", () => {
    const stops = resolvePointStops(data, 0, 9990)!;

    expect(stops).toEqual({ from: 0, to: 999, step: 50 });
  });

  it("окно между точками или без данных — null", () => {
    expect(resolvePointStops(data, 101, 109)).toBeNull();
    expect(resolvePointStops([], 0, 1)).toBeNull();
  });
});

describe("nextPointStop", () => {
  const stops = { from: 10, to: 20, step: 4 };

  it("с края, дальше шагами и до самого края", () => {
    expect(nextPointStop(stops, null, "forward")).toBe(10);
    expect(nextPointStop(stops, null, "backward")).toBe(20);
    expect(nextPointStop(stops, 10, "forward")).toBe(14);
    expect(nextPointStop(stops, 18, "forward")).toBe(20);
    expect(nextPointStop(stops, 12, "backward")).toBe(10);
  });

  it("окно ушло от выбранной точки — заново с края", () => {
    expect(nextPointStop(stops, 500, "forward")).toBe(10);
  });
});

describe("описание", () => {
  const series: IChartSeries[] = [
    {
      id: "a",
      label: "Выручка",
      color: "",
      data: [
        { x: 0, y: 5 },
        { x: 1, y: 7, label: "2 января" },
        { x: 2, y: null },
      ],
    },
    { id: "b", color: "", data: [{ x: 0, y: null }] },
  ];

  it("сводка — последние значения, пустые серии не называются", () => {
    expect(describeSeries(series)).toBe("Выручка: 7");
  });

  it("точка — подпись или номер", () => {
    const point = (index: number) => [
      { series: series[0], datum: { ...series[0].data[index], y: 7 } },
    ];

    expect(describePoint(point(1), 1, 3)).toBe("2 января. Выручка: 7");
    expect(describePoint(point(0), 0, 3)).toBe("Точка 1 из 3. Выручка: 7");
    expect(describePoint(null, 2, 3)).toBe("Точка 3 из 3. Нет данных");
  });
});
