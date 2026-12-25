import { quantizePulse } from "../skeleton-pulse";

/** Разных значений за полупериод 1 → 0.5 длиной `frames` кадров. */
const updates = (frames: number) =>
  new Set(
    Array.from({ length: frames + 1 }, (_, i) =>
      quantizePulse(1 - (0.5 * i) / frames),
    ),
  ).size;

describe("quantizePulse", () => {
  it("в покое — полная прозрачность без сдвига", () => {
    expect(quantizePulse(1)).toBe(1);
  });

  it("отличается от точного значения не больше чем на полшага", () => {
    for (let value = 0.5; value <= 1; value += 0.01) {
      expect(Math.abs(quantizePulse(value) - value)).toBeLessThanOrEqual(
        0.0201,
      );
    }
  });

  it("число обновлений не растёт с частотой экрана", () => {
    expect(updates(42)).toBeLessThanOrEqual(14);
    expect(updates(84)).toBe(updates(42));
  });

  it("worklet", () => {
    expect(quantizePulse.toString()).toMatch(/["']worklet["']/);
  });
});
