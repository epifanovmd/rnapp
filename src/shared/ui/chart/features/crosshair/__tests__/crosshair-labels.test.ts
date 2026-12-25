import type { IChartSeries } from "../../../core/types";
import { buildCrosshairLabels } from "../crosshair-labels";

const font = {
  measureText: (text: string) => ({
    x: 0,
    y: 0,
    width: text.length * 10,
    height: 10,
  }),
};
const series: IChartSeries[] = [
  { id: "a", color: "red", data: [1, 2].map((y, x) => ({ x, y })) },
  { id: "b", color: "blue", data: [50].map((y, x) => ({ x, y })) },
];

describe("buildCrosshairLabels", () => {
  it("X — по первой серии, Y — по каждой", () => {
    expect(
      buildCrosshairLabels(series, [0, 0], {
        font,
        formatX: value => `x${value}`,
        formatY: (value, item) => `${item.id}${value}`,
      }),
    ).toEqual({
      x: { text: "x0", width: 20 },
      y: [
        { text: "a1", width: 20 },
        { text: "b50", width: 30 },
      ],
    });
  });

  it("точки нет — подпись пустая, места серий сохраняются", () => {
    const { x, y } = buildCrosshairLabels(series, [1, -1], {
      font,
      formatX: String,
      formatY: String,
    });

    expect(x.text).toBe("1");
    expect(y.map(label => label.text)).toEqual(["2", ""]);
  });

  it("разрыв — подпись Y пустая, X остаётся", () => {
    const gap: IChartSeries = { id: "g", color: "", data: [{ x: 7, y: null }] };
    const { x, y } = buildCrosshairLabels([gap], [0], {
      font,
      formatX: String,
      formatY: String,
    });

    expect(x.text).toBe("7");
    expect(y[0].text).toBe("");
  });

  it("без форматтеров и без касания — пусто", () => {
    expect(buildCrosshairLabels(series, [0, 0], { font })).toEqual({
      x: { text: "", width: 0 },
      y: [],
    });
    expect(
      buildCrosshairLabels(series, [], { font, formatX: String }).x.text,
    ).toBe("");
  });
});
