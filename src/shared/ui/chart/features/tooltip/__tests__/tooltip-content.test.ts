import type { IChartSeries } from "../../../core/types";
import { buildTooltipContent } from "../tooltip-content";

const font = {
  measureText: (text: string) => ({
    x: 0,
    y: 0,
    width: text.length * 10,
    height: 10,
  }),
};
const series: IChartSeries[] = [
  { id: "a", color: "red", data: [1, 2, 3].map((y, x) => ({ x, y })) },
  { id: "b", color: "blue", data: [100].map((y, x) => ({ x, y })) },
];
const options = {
  font,
  formatRow: ({
    series: { id },
    datum,
  }: {
    series: IChartSeries;
    datum: { y: number };
  }) => `${id}${datum.y}`,
};

describe("buildTooltipContent", () => {
  it("строка на серию с точкой, ширина — по самой длинной", () => {
    expect(buildTooltipContent(series, 0, -1, options)).toEqual({
      title: "",
      titleWidth: 0,
      rows: [
        { text: "a1", color: "red" },
        { text: "b100", color: "blue" },
      ],
      textWidth: 40,
    });
  });

  it("серия без точки по индексу пропускается", () => {
    expect(buildTooltipContent(series, 2, -1, options).rows).toEqual([
      { text: "a3", color: "red" },
    ]);
  });

  it("два касания — слева направо, а не по порядку пальцев", () => {
    expect(
      buildTooltipContent(series, 2, 1, options).rows.map(row => row.text),
    ).toEqual(["a2", "a3"]);
  });

  it("разрыв в точке — строки серии нет", () => {
    const gap: IChartSeries = { id: "g", color: "", data: [{ x: 0, y: null }] };

    expect(buildTooltipContent([gap, series[1]], 0, -1, options).rows).toEqual([
      { text: "b100", color: "blue" },
    ]);
  });

  it("свой порядок строк и заголовок по нему", () => {
    const content = buildTooltipContent(series, 0, -1, {
      ...options,
      sortPoints: (a, b) => b.datum.y - a.datum.y,
      formatTitle: ([first]) => `макс ${first.datum.y}`,
    });

    expect(content.rows.map(row => row.text)).toEqual(["b100", "a1"]);
    expect(content).toMatchObject({ title: "макс 100", titleWidth: 80 });
  });

  it("нет касания — пусто", () => {
    expect(buildTooltipContent(series, -1, -1, options)).toEqual({
      title: "",
      titleWidth: 0,
      rows: [],
      textWidth: 0,
    });
  });
});
