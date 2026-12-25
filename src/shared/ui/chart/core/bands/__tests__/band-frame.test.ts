import { createLinearScale } from "../../scale/linear-scale";
import { BandSizing, resolveBandFrame } from "../band-frame";

const SIZING: BandSizing = {
  minWidth: 3,
  maxWidth: 48,
  gap: 0.25,
  groupGap: 2,
};
const levelsOf = (...lengths: number[]) =>
  lengths.map((count, level) => ({
    xs: Float64Array.from(
      { length: count },
      (_, index) => (index + 0.5) * Math.pow(2, level) - 0.5,
    ),
  }));
const LEVELS = levelsOf(1000, 500, 250, 125, 63);

describe("resolveBandFrame", () => {
  it("ширина — шаг без просвета, столбец по центру точки", () => {
    const frame = resolveBandFrame(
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
      resolveBandFrame(LEVELS, scale, 1, index, 2, SIZING)!,
    );

    expect(a.width).toBe(14);
    expect(b.offset - (a.offset + a.width)).toBe(2);
    expect(a.offset).toBe(-(b.offset + b.width));
  });

  it("при отдалении столбцы сливаются, а не истончаются", () => {
    for (const span of [50, 200, 999]) {
      const frame = resolveBandFrame(
        LEVELS,
        createLinearScale([0, span], [0, 400]),
        1,
        0,
        1,
        SIZING,
      )!;

      expect(frame.width).toBeGreaterThanOrEqual(SIZING.minWidth);
      expect(frame.width).toBeLessThanOrEqual(frame.band);
      expect(frame.to - frame.from + 1).toBeLessThanOrEqual(
        400 / SIZING.minWidth + 2,
      );
    }
  });

  it("шире предела не бывает; фиксированная ширина — как задана", () => {
    const scale = createLinearScale([0, 2], [0, 400]);

    expect(resolveBandFrame(LEVELS, scale, 1, 0, 1, SIZING)!.width).toBe(48);
    expect(
      resolveBandFrame(LEVELS, scale, 1, 0, 1, { ...SIZING, fixedWidth: 10 })!
        .width,
    ).toBe(10);
  });

  it("одна точка и пустые данные", () => {
    const scale = createLinearScale([-1, 1], [0, 400]);

    expect(resolveBandFrame(levelsOf(1), scale, 0, 0, 1, SIZING)).toMatchObject(
      {
        from: 0,
        to: 0,
        width: 48,
      },
    );
    expect(resolveBandFrame(levelsOf(0), scale, 0, 0, 1, SIZING)).toBeNull();
  });
});

describe("worklet", () => {
  it("объявлена как worklet", () => {
    expect(resolveBandFrame.toString()).toMatch(/["']worklet["']/);
  });
});
