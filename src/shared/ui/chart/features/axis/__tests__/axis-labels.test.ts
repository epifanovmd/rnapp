import { shapeGlyphs } from "../../../core/utils/glyph-run";
import { labelStride, layoutAxisLabels } from "../layout-axis-labels";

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

describe("labelStride", () => {
  const values = [0, 10, 20, 30, 40];
  const scaleOf = (width: number) => ({ d0: 0, d1: 40, r0: 0, r1: width });

  it("помещаются — все, тесно — через одну и реже", () => {
    const sizes = values.map(() => 30);

    expect(labelStride(values, sizes, scaleOf(400))).toBe(1);
    expect(labelStride(values, sizes, scaleOf(80))).toBe(2);
    expect(labelStride(values, sizes, scaleOf(40))).toBe(4);
  });

  it("при прокрутке остаются те же подписи — без мигания", () => {
    const run = { ids: [], offsets: [], width: 1 };
    const shown = (from: number) => {
      const window = Array.from({ length: 9 }, (_, index) => from + index * 10);

      return layoutAxisLabels(
        { values: window, runs: window.map(() => run), widths: window },
        { d0: from, d1: from + 80, r0: 0, r1: 100 },
        x => ({ x, y: 0 }),
        2,
      ).map(({ index }) => window[index]);
    };

    expect(shown(0).filter(value => value >= 30)).toEqual(
      shown(10).filter(value => value >= 30 && value <= 80),
    );
  });
});
