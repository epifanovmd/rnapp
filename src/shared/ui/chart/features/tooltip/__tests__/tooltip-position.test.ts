import type { ChartDimensions } from "../../../core/types";
import { tooltipOrigin, TooltipPlacementOptions } from "../tooltip-position";

const DIMENSIONS: ChartDimensions = {
  width: 300,
  height: 200,
  padding: { left: 20, right: 10, top: 10, bottom: 30 },
  plotWidth: 270,
  plotHeight: 160,
};
const SIZE = { width: 80, height: 40 };
const at = (
  x: number,
  y: number,
  options: Partial<TooltipPlacementOptions> = {},
) =>
  tooltipOrigin({ x, y }, SIZE, DIMENSIONS, {
    placement: "above-left",
    side: "top",
    offset: 10,
    ...options,
  });

describe("tooltipOrigin", () => {
  it("над точкой слева, у левого края — справа", () => {
    expect(at(200, 100)).toEqual({ x: 110, y: 50 });
    expect(at(60, 100)).toEqual({ x: 70, y: 50 });
  });

  it("в углу — независимо от точки", () => {
    expect(at(200, 100, { placement: "top-left" })).toEqual({ x: 20, y: 10 });
    expect(at(200, 100, { placement: "top-right" })).toEqual({
      x: 210,
      y: 10,
    });
  });

  it("follow — с заданной стороны", () => {
    const follow = (side: TooltipPlacementOptions["side"]) =>
      at(150, 100, { placement: "follow", side });

    expect(follow("top")).toEqual({ x: 110, y: 50 });
    expect(follow("bottom")).toEqual({ x: 110, y: 110 });
    expect(follow("left")).toEqual({ x: 60, y: 80 });
    expect(follow("right")).toEqual({ x: 160, y: 80 });
  });

  it("за область графика не выходит, даже если не помещается", () => {
    expect(at(290, 15)).toMatchObject({ y: 10 });
    expect(at(290, 199, { placement: "follow", side: "bottom" })).toEqual({
      x: 210,
      y: 130,
    });
    expect(
      tooltipOrigin(
        { x: 100, y: 100 },
        { width: 900, height: 900 },
        DIMENSIONS,
        { placement: "above-left", side: "top", offset: 0 },
      ),
    ).toEqual({ x: 20, y: 10 });
  });

  it("объявлен как worklet", () => {
    expect(tooltipOrigin.toString()).toMatch(/["']worklet["']/);
  });
});
