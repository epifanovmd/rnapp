import type { IChartSeries } from "../../../core/types";
import { resolveBarPalette } from "../bar-colors";
import { resolveBarGroups } from "../bar-groups";
import { buildBarLevels } from "../bar-levels";
import { barValuesKey, placeBarValues } from "../bar-values";

const series = (id: string, ys: (number | null)[], stack?: string) => ({
  id,
  color: "blue",
  stack,
  data: ys.map((y, x) => ({ x, y })),
});

describe("resolveBarGroups", () => {
  it("стопка занимает одно место, внешняя — последняя", () => {
    const items: IChartSeries[] = [
      series("a", [], "s"),
      series("b", []),
      series("c", [], "s"),
    ];
    const { slots, groupCount } = resolveBarGroups(items);

    expect(groupCount).toBe(2);
    expect(slots.map(slot => slot.groupIndex)).toEqual([0, 1, 0]);
    expect(slots.map(slot => slot.isOuter)).toEqual([false, true, true]);
  });
});

describe("resolveBarPalette", () => {
  it("один цвет — без индексов", () => {
    expect(resolveBarPalette(series("a", [1, -1]))).toEqual({
      colors: ["blue"],
    });
    expect(resolveBarPalette(series("a", [1, 2]), undefined, "red")).toEqual({
      colors: ["blue"],
    });
  });

  it("отрицательные и свои цвета; свой важнее", () => {
    const palette = resolveBarPalette(
      series("a", [1, -1, -9, null]),
      point => (point.y === -9 ? "gold" : undefined),
      "red",
    );

    expect(palette.colors).toEqual(["blue", "red", "gold"]);
    expect([...palette.indexes!]).toEqual([0, 1, 2, 0]);
  });
});

describe("buildBarLevels", () => {
  const ys = Float64Array.from({ length: 128 }, (_, index) =>
    index === 5 ? -50 : index === 9 ? NaN : 1,
  );
  const xs = Float64Array.from({ length: 128 }, (_, index) => index);

  it("max — крайнее по модулю значение и его цвет", () => {
    const colors = new Uint8Array(128);

    colors[5] = 1;

    const [, merged] = buildBarLevels({ xs, ys }, "max", colors);

    expect(merged.xs[2]).toBe(4.5);
    expect(merged.ys[2]).toBe(-50);
    expect(merged.colors![2]).toBe(1);
    expect(merged.ys[4]).toBe(1);
  });

  it("стопка усредняется — отрезки остаются встык", () => {
    const lower = Float64Array.from({ length: 128 }, (_, index) => index % 7);
    const upper = lower.map(value => value + 3);
    const bases = new Float64Array(128);
    const a = buildBarLevels({ xs, ys: lower, bases }, "max");
    const b = buildBarLevels({ xs, ys: upper, bases: lower }, "max");

    expect(b[1].bases).toEqual(a[1].ys);
  });
});

describe("подписи значений", () => {
  const frame = { level: 0, from: 3, to: 20, offset: -10, width: 20, band: 30 };
  const run = (width: number) => ({ ids: [1], offsets: [0], width });
  const scale = { d0: 0, d1: 10, r0: 0, r1: 100 };
  const yScale = { d0: 0, d1: 10, r0: 100, r1: 0 };

  it("участок кратен шагу; слитым и узким — не нужны", () => {
    expect(barValuesKey(frame)).toBe("0:31");
    expect(barValuesKey({ ...frame, level: 1 })).toBe("");
    expect(barValuesKey({ ...frame, band: 5 })).toBe("");
  });

  it("снаружи у дальнего края; шире места — пропуск", () => {
    const level = { xs: Float64Array.of(0, 5), ys: Float64Array.of(4, 5) };

    expect(
      placeBarValues(
        { from: 0, runs: [run(10), run(40)] },
        level,
        { ...frame, from: 0, to: 1 },
        scale,
        yScale,
        100,
        10,
      ),
    ).toEqual([{ index: 0, x: -5, y: 56 }]);
  });

  it("в стопке — посередине отрезка, тонкий отрезок без подписи", () => {
    const level = {
      xs: Float64Array.of(0, 5),
      ys: Float64Array.of(6, 1),
      bases: Float64Array.of(2, 0.5),
    };
    const placed = placeBarValues(
      { from: 0, runs: [run(10), run(10)] },
      level,
      { ...frame, from: 0, to: 1 },
      scale,
      yScale,
      100,
      10,
    );

    expect(placed.map(item => item.index)).toEqual([0]);
    expect(placed[0].y).toBeCloseTo(63.5);
  });
});
