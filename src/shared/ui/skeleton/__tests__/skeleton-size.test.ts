import { resolveSkeletonSize } from "../skeleton-size";

describe("resolveSkeletonSize", () => {
  it("по умолчанию — на всю ширину, высота строки", () => {
    expect(resolveSkeletonSize({})).toEqual({ width: "100%", height: 16 });
  });

  it("явные размеры и flex сохраняются", () => {
    expect(resolveSkeletonSize({ width: 72, height: 28, flex: 1 })).toEqual({
      width: 72,
      height: 28,
      flex: 1,
    });
  });

  it("круг — квадрат по ширине, высота игнорируется", () => {
    expect(
      resolveSkeletonSize({ circle: true, width: 40, height: 10 }),
    ).toEqual({ width: 40, height: 40 });
  });
});
