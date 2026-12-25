import { createLinearScale } from "../../../core/scale/linear-scale";
import { barRect, BarSizing, resolveBarFrame } from "../bar-layout";
import { buildBarLevels } from "../bar-levels";

const SIZING: BarSizing = {
  minBarWidth: 3,
  maxBarWidth: 48,
  gap: 0.25,
  groupGap: 2,
};
const levelsOf = (count: number) =>
  buildBarLevels(
    {
      xs: Float64Array.from({ length: count }, (_, index) => index),
      ys: Float64Array.from({ length: count }, (_, index) => index + 1),
    },
    "max",
  );
const LEVELS = levelsOf(1000);
const Y = createLinearScale([0, 100], [200, 0]);

describe("resolveBarFrame", () => {
  it("ширина — шаг без просвета, столбец по центру точки", () => {
    const frame = resolveBarFrame(
      LEVELS,
      createLinearScale([0, 10], [0, 400]),
      1,
      0,
      1,
      SIZING,
    )!;

    expect(frame).toMatchObject({ level: 0, band: 40, width: 30, offset: -15 });
    expect(frame.from).toBe(0);
    expect(frame.to).toBe(10);
  });

  it("серии рядом делят место и не перекрываются", () => {
    const scale = createLinearScale([0, 10], [0, 400]);
    const [a, b] = [0, 1].map(index =>
      resolveBarFrame(LEVELS, scale, 1, index, 2, SIZING)!,
    );

    expect(a.width).toBe(14);
    expect(b.offset - (a.offset + a.width)).toBe(2);
    expect(a.offset).toBe(-(b.offset + b.width));
  });

  it("при отдалении столбцы сливаются, а не истончаются", () => {
    for (const span of [50, 200, 999]) {
      const frame = resolveBarFrame(
        LEVELS,
        createLinearScale([0, span], [0, 400]),
        1,
        0,
        1,
        SIZING,
      )!;

      expect(frame.width).toBeGreaterThanOrEqual(SIZING.minBarWidth);
      expect(frame.width).toBeLessThanOrEqual(frame.band);
      expect(frame.to - frame.from + 1).toBeLessThanOrEqual(
        400 / SIZING.minBarWidth + 2,
      );
    }
  });

  it("шире предела не бывает; фиксированная ширина — как задана", () => {
    const scale = createLinearScale([0, 2], [0, 400]);

    expect(resolveBarFrame(LEVELS, scale, 1, 0, 1, SIZING)!.width).toBe(48);
    expect(
      resolveBarFrame(LEVELS, scale, 1, 0, 1, { ...SIZING, barWidth: 10 })!
        .width,
    ).toBe(10);
  });

  it("одна точка и пустые данные", () => {
    const scale = createLinearScale([-1, 1], [0, 400]);

    expect(resolveBarFrame(levelsOf(1), scale, 0, 0, 1, SIZING)).toMatchObject({
      from: 0,
      to: 0,
      width: 48,
    });
    expect(resolveBarFrame(levelsOf(0), scale, 0, 0, 1, SIZING)).toBeNull();
  });
});

describe("barRect", () => {
  const xScale = createLinearScale([0, 10], [0, 400]);
  const frame = resolveBarFrame(levelsOf(3), xScale, 1, 0, 1, SIZING)!;
  const level = (ys: number[], bases?: number[]) => ({
    xs: Float64Array.of(0, 1, 2),
    ys: Float64Array.from(ys),
    bases: bases && Float64Array.from(bases),
  });

  it("вверх и вниз от базовой линии", () => {
    const bars = level([50, -10, 0]);
    const scale = createLinearScale([-50, 50], [200, 0]);

    expect(barRect(bars, 0, frame, xScale, scale, 100)).toEqual({
      x: -15,
      y: 0,
      width: 30,
      height: 100,
      up: true,
    });
    expect(barRect(bars, 1, frame, xScale, scale, 100)).toMatchObject({
      y: 100,
      height: 20,
      up: false,
    });
  });

  it("ноль и разрыв не рисуются", () => {
    const bars = level([0, NaN, 1]);

    expect(barRect(bars, 0, frame, xScale, Y, 200)).toBeNull();
    expect(barRect(bars, 1, frame, xScale, Y, 200)).toBeNull();
  });

  it("в стопке — от своего низа, а не от базовой линии", () => {
    expect(
      barRect(level([50, 0, 0], [25, 0, 0]), 0, frame, xScale, Y, 200),
    ).toMatchObject({ y: 100, height: 50 });
  });
});

describe("worklet", () => {
  it("функции объявлены как worklet", () => {
    for (const fn of [resolveBarFrame, barRect]) {
      expect(fn.toString()).toMatch(/["']worklet["']/);
    }
  });
});
