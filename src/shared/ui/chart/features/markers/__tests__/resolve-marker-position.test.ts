import { packSeries } from "../../../core/data/series-columns";
import { createLinearScale } from "../../../core/scale/linear-scale";
import { resolveMarkerPosition } from "../resolve-marker-position";

jest.mock("../../../core", () => ({
  ...jest.requireActual("../../../core/lod/lod"),
  ...jest.requireActual("../../../core/scale/linear-scale"),
}));

const { columns } = packSeries([
  { id: "sum", color: "", data: [{ x: 0, y: 50 }] },
  { id: "rate", color: "", yAxis: "right", data: [{ x: 0, y: 5 }] },
  { id: "gap", color: "", data: [{ x: 0, y: null }] },
]);
const xScale = createLinearScale([0, 10], [0, 100]);
const yScales = {
  left: createLinearScale([0, 100], [200, 0]),
  right: createLinearScale([0, 10], [200, 0]),
};
const PADDING = { left: 10, top: 20, right: 0, bottom: 0 };

const resolve = (anchor: Parameters<typeof resolveMarkerPosition>[0]) =>
  resolveMarkerPosition(anchor, columns, xScale, yScales, PADDING);

describe("resolveMarkerPosition", () => {
  it("точка серии — по шкале её оси", () => {
    expect(resolve({ kind: "series", seriesId: "sum", x: 0 })?.y).toBe(100);
    expect(resolve({ kind: "series", seriesId: "rate", x: 0 })?.y).toBe(100);
  });

  it("точка домена — по указанной оси, по умолчанию левой", () => {
    expect(resolve({ kind: "domain", x: 5, y: 5 })).toEqual({ x: 50, y: 190 });
    expect(resolve({ kind: "domain", x: 5, y: 5, yAxis: "right" })).toEqual({
      x: 50,
      y: 100,
    });
  });

  it("пиксели — от области графика", () => {
    expect(resolve({ kind: "pixel", x: 1, y: 2 })).toEqual({ x: 11, y: 22 });
  });

  it("точка за краем окна по X — маркера нет, на осях он не рисуется", () => {
    expect(resolve({ kind: "domain", x: 11, y: 5 })).toBeNull();
    expect(resolve({ kind: "domain", x: 10, y: 5 })).not.toBeNull();
    expect(
      resolveMarkerPosition(
        { kind: "series", seriesId: "sum", x: 0 },
        columns,
        createLinearScale([1, 10], [0, 100]),
        yScales,
        PADDING,
      ),
    ).toBeNull();
  });

  it("разрыв или нет серии — маркера нет", () => {
    expect(resolve({ kind: "series", seriesId: "gap", x: 0 })).toBeNull();
    expect(resolve({ kind: "series", seriesId: "none", x: 0 })).toBeNull();
  });
});
