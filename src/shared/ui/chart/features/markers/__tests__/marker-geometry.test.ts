import {
  boundsTarget,
  findMarkerAt,
  markerBounds,
  markerShapePath,
} from "../marker-geometry";

const circle = boundsTarget(markerBounds("circle", 5));

describe("markerBounds", () => {
  it("булавка стоит остриём на точке, остальные — по центру", () => {
    expect(markerBounds("pin", 10)).toMatchObject({
      top: -26,
      bottom: 0,
    });
    expect(markerBounds("square", 10)).toMatchObject({
      top: -10,
      bottom: 10,
    });
  });
});

describe("markerShapePath", () => {
  it("замкнутый контур у каждой формы", () => {
    for (const shape of [
      "circle",
      "square",
      "diamond",
      "triangle",
      "pin",
    ] as const) {
      expect(markerShapePath(shape, 6)).toMatch(/^M.*Z$/);
    }
  });
});

describe("findMarkerAt", () => {
  const positions = [{ x: 10, y: 10 }, null, { x: 40, y: 10 }];
  const targets = [circle, circle, circle];

  it("попадание с запасом, мимо — -1", () => {
    expect(findMarkerAt(positions, targets, 20, 10, 6)).toBe(0);
    expect(findMarkerAt(positions, targets, 25, 10, 6)).toBe(-1);
  });

  it("из перекрывающихся — ближайший", () => {
    expect(findMarkerAt(positions, targets, 27, 10, 30)).toBe(2);
  });

  it("булавка нажимается по головке, а не по острию", () => {
    const pin = [boundsTarget(markerBounds("pin", 10))];
    const point = [{ x: 0, y: 100 }];

    expect(findMarkerAt(point, pin, 0, 80, 0)).toBe(0);
    expect(findMarkerAt(point, pin, 0, 110, 0)).toBe(-1);
  });

  it("своя форма не по центру нажимается там, где нарисована", () => {
    const flag = [boundsTarget({ left: 0, right: 20, top: -30, bottom: -10 })];
    const point = [{ x: 100, y: 100 }];

    expect(findMarkerAt(point, flag, 112, 78, 0)).toBe(0);
    expect(findMarkerAt(point, flag, 90, 100, 0)).toBe(-1);
  });

  it("объявлена как worklet", () => {
    expect(findMarkerAt.toString()).toMatch(/["']worklet["']/);
  });
});
