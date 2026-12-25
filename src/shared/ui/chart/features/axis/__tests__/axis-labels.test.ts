import { shapeGlyphs } from "../glyph-run";
import { layoutAxisLabels } from "../layout-axis-labels";

jest.mock("../../../core", () =>
  jest.requireActual("../../../core/scale/linear-scale"),
);

const font = {
  getGlyphIDs: (text: string) => [...text].map(char => char.charCodeAt(0)),
  getGlyphWidths: (ids: number[]) => ids.map((_, index) => index + 5),
};

describe("shapeGlyphs", () => {
  it("смещения — сумма ширин предыдущих глифов", () => {
    expect(shapeGlyphs(font, "abc")).toEqual({
      ids: [97, 98, 99],
      offsets: [0, 5, 11],
      width: 18,
    });
  });

  it("пустой текст", () => {
    expect(shapeGlyphs(font, "")).toEqual({ ids: [], offsets: [], width: 0 });
  });
});

describe("layoutAxisLabels", () => {
  it("только деления внутри окна, с индексом подписи", () => {
    const run = { ids: [], offsets: [], width: 10 };

    expect(
      layoutAxisLabels(
        {
          values: [-10, 0, 50, 100, 150],
          runs: [run, run, run, run, run],
          widths: [10, 10, 20, 10, 10],
        },
        { d0: 0, d1: 100, r0: 0, r1: 200 },
        (pixel, width) => ({ x: pixel - width / 2, y: 7 }),
      ),
    ).toEqual([
      { index: 1, x: -5, y: 7 },
      { index: 2, x: 90, y: 7 },
      { index: 3, x: 195, y: 7 },
    ]);
  });
});
