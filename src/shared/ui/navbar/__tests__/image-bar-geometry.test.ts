import { IMAGE_BAR_MAX_STRETCH, imageBarFrame } from "../image-bar-geometry";

const HEIGHT = 300;
const LIMIT = HEIGHT * IMAGE_BAR_MAX_STRETCH;

/** Верх и низ слоя высотой `HEIGHT` у нижнего края окна обрезки, на экране. */
const edges = (visible: number, scale: "imageScale" | "scrimScale") => {
  const frame = imageBarFrame(visible, HEIGHT);
  const center = frame.clipShift + LIMIT - HEIGHT / 2 + frame.contentShift;
  const half = (HEIGHT * frame[scale]) / 2;

  return { top: center - half, bottom: center + half };
};

describe("imageBarFrame", () => {
  it("в покое трансформов нет, кроме места окна", () => {
    expect(imageBarFrame(HEIGHT, HEIGHT)).toEqual({
      clipShift: -HEIGHT,
      contentShift: 0,
      imageScale: 1,
      scrimScale: 1,
    });
  });

  it("низ окна обрезки — низ шапки", () => {
    for (const visible of [100, 200, 300, 420, 600]) {
      expect(imageBarFrame(visible, HEIGHT).clipShift + LIMIT).toBe(visible);
    }
  });

  it("затемнение ровно накрывает видимую часть на любом размере", () => {
    for (const visible of [100, 200, 300, 420, 600]) {
      const { top, bottom } = edges(visible, "scrimScale");

      expect(top).toBeCloseTo(0);
      expect(bottom).toBeCloseTo(visible);
    }
  });

  it("картинка накрывает видимую часть и не сжимается при схлопывании", () => {
    for (const visible of [100, 200, 300, 420, 600]) {
      const { top, bottom } = edges(visible, "imageScale");

      expect(top).toBeLessThanOrEqual(0.001);
      expect(bottom).toBeGreaterThanOrEqual(visible - 0.001);
    }
    expect(imageBarFrame(100, HEIGHT).imageScale).toBe(1);
  });

  it("растяжение ограничено запасом окна", () => {
    expect(imageBarFrame(5000, HEIGHT)).toEqual(imageBarFrame(LIMIT, HEIGHT));
  });

  it("worklet", () => {
    expect(imageBarFrame.toString()).toMatch(/["']worklet["']/);
  });
});
