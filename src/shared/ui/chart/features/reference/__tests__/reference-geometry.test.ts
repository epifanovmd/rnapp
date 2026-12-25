import { createLinearScale } from "../../../core/scale/linear-scale";
import {
  bandLabelOrigin,
  referenceBandRect,
  referenceLabelOrigin,
  referencePixel,
} from "../reference-geometry";

const PLOT = {
  left: 40,
  right: 340,
  top: 10,
  bottom: 210,
  width: 300,
  height: 200,
};
const Y = createLinearScale([0, 100], [210, 10]);
const X = createLinearScale([0, 10], [40, 340]);

describe("referencePixel", () => {
  it("значение в окне — пиксель, за краем — null", () => {
    expect(referencePixel(Y, 50)).toBe(110);
    expect(referencePixel(Y, 100)).toBe(10);
    expect(referencePixel(Y, 120)).toBeNull();
    expect(referencePixel(X, -1)).toBeNull();
  });
});

describe("referenceBandRect", () => {
  it("горизонтальная и вертикальная зона", () => {
    expect(referenceBandRect("y", Y, PLOT, 25, 75)).toEqual({
      x: 40,
      y: 60,
      width: 300,
      height: 100,
    });
    expect(referenceBandRect("x", X, PLOT, 2, 4)).toEqual({
      x: 100,
      y: 10,
      width: 60,
      height: 200,
    });
  });

  it("открытый край — до края графика", () => {
    expect(referenceBandRect("y", Y, PLOT, 75)).toMatchObject({
      y: 10,
      height: 50,
    });
    expect(referenceBandRect("y", Y, PLOT, undefined, 25)).toMatchObject({
      y: 160,
      height: 50,
    });
  });

  it("за край не выходит, невидимая — null", () => {
    expect(referenceBandRect("x", X, PLOT, -5, 5)).toMatchObject({
      x: 40,
      width: 150,
    });
    expect(referenceBandRect("x", X, PLOT, 20, 30)).toBeNull();
  });
});

describe("referenceLabelOrigin", () => {
  const size = { width: 60, height: 16 };

  it("над горизонтальной линией, у верхнего края — под ней", () => {
    expect(referenceLabelOrigin("y", 110, PLOT, size, "start")).toEqual({
      x: 44,
      y: 90,
    });
    expect(referenceLabelOrigin("y", 12, PLOT, size, "end")).toEqual({
      x: 276,
      y: 16,
    });
  });

  it("справа от вертикальной, у правого края — слева", () => {
    expect(referenceLabelOrigin("x", 100, PLOT, size, "start")).toEqual({
      x: 104,
      y: 14,
    });
    expect(referenceLabelOrigin("x", 330, PLOT, size, "center")).toEqual({
      x: 266,
      y: 102,
    });
  });
});

describe("bandLabelOrigin", () => {
  const size = { width: 60, height: 16 };

  it("внутри зоны, у её верхнего или левого края", () => {
    expect(bandLabelOrigin("y", 60, PLOT, size, "end")).toEqual({
      x: 276,
      y: 64,
    });
    expect(bandLabelOrigin("x", 100, PLOT, size, "start")).toEqual({
      x: 104,
      y: 14,
    });
  });
});

describe("worklet", () => {
  it("функции объявлены как worklet", () => {
    for (const fn of [
      bandLabelOrigin,
      referencePixel,
      referenceBandRect,
      referenceLabelOrigin,
    ]) {
      expect(fn.toString()).toMatch(/["']worklet["']/);
    }
  });
});
