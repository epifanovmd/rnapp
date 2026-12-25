import type { PointColumns } from "../../data/point-columns";
import {
  buildGroupLodLevels,
  buildLodLevels,
  lowerBoundX,
  nearestIndexX,
  sliceExtent,
  upperBoundX,
  visibleSlice,
} from "../lod";

const line = (count: number, y = (x: number) => x): PointColumns => ({
  xs: Float64Array.from({ length: count }, (_, x) => x),
  ys: Float64Array.from({ length: count }, (_, x) => y(x)),
});

describe("buildLodLevels", () => {
  it("уровень 0 — исходные данные без копии", () => {
    const data = line(10);

    expect(buildLodLevels(data)[0]).toBe(data);
  });

  it("каждый уровень примерно вдвое короче, пока длинный", () => {
    const levels = buildLodLevels(line(10_000));

    expect(levels.length).toBeGreaterThan(5);
    for (let index = 1; index < levels.length; index++) {
      expect(levels[index].xs.length).toBeLessThanOrEqual(
        // Неполная последняя корзина даёт до двух точек.
        Math.ceil(levels[index - 1].xs.length / 2) + 1,
      );
    }
    expect(levels[levels.length - 1].xs.length).toBeLessThanOrEqual(128);
  });

  it("пики сохраняются на всех уровнях", () => {
    const data = line(5000, x => (x === 3333 ? 1000 : x === 1234 ? -1000 : 0));
    const levels = buildLodLevels(data);

    for (const level of levels) {
      expect(Math.max(...level.ys)).toBe(1000);
      expect(Math.min(...level.ys)).toBe(-1000);
    }
  });

  it("порядок по X сохраняется", () => {
    const levels = buildLodLevels(line(3000, x => Math.sin(x)));

    for (const level of levels) {
      for (let index = 1; index < level.xs.length; index++) {
        expect(level.xs[index]).toBeGreaterThan(level.xs[index - 1]);
      }
    }
  });
});

describe("разрывы", () => {
  const data = line(4096, x => (x >= 1000 && x < 1400 ? NaN : x));
  const levels = buildLodLevels(data);

  it("широкий разрыв остаётся на уровнях, где он виден", () => {
    for (const { xs, ys } of levels.slice(0, 5)) {
      const inside = [...ys].filter(
        (_, index) => xs[index] >= 1000 && xs[index] < 1400,
      );

      expect(inside.some(Number.isNaN)).toBe(true);
    }
  });

  it("значения рядом с разрывом не теряются", () => {
    for (const { ys } of levels) {
      const values = [...ys].filter(y => !Number.isNaN(y));

      expect(Math.min(...values)).toBe(0);
      expect(Math.max(...values)).toBe(4095);
    }
  });

  it("одиночные пропуски уходят с первым же уровнем", () => {
    const sparse = buildLodLevels(line(1024, x => (x % 4 === 0 ? NaN : x)));

    expect([...sparse[1].ys].some(Number.isNaN)).toBe(false);
  });

  it("экстент среза разрывы не портят", () => {
    expect(
      sliceExtent(data, { level: 0, from: 990, to: 1410 }, 990, 1410),
    ).toEqual([990, 1410]);
    expect(
      sliceExtent(data, { level: 0, from: 1100, to: 1200 }, 1100, 1200),
    ).toBeNull();
  });
});

describe("поиск по X", () => {
  const xs = Float64Array.of(0, 10, 20, 30);

  it("lowerBoundX / upperBoundX", () => {
    expect(lowerBoundX(xs, 15)).toBe(2);
    expect(lowerBoundX(xs, 20)).toBe(2);
    expect(lowerBoundX(xs, 99)).toBe(4);
    expect(upperBoundX(xs, 15)).toBe(1);
    expect(upperBoundX(xs, 20)).toBe(2);
    expect(upperBoundX(xs, -1)).toBe(-1);
  });

  it("nearestIndexX", () => {
    expect(nearestIndexX(xs, 14)).toBe(1);
    expect(nearestIndexX(xs, 16)).toBe(2);
    expect(nearestIndexX(xs, 15)).toBe(1);
    expect(nearestIndexX(xs, 100)).toBe(3);
    expect(nearestIndexX(new Float64Array(0), 1)).toBe(-1);
  });
});

describe("visibleSlice", () => {
  it("срез с точкой за каждым краем", () => {
    const levels = buildLodLevels(line(100));

    expect(visibleSlice(levels, 10.5, 20.5, 1000)).toEqual({
      level: 0,
      from: 10,
      to: 21,
    });
  });

  it("на краях данных не выходит за массив", () => {
    const levels = buildLodLevels(line(100));

    expect(visibleSlice(levels, 0, 99, 1000)).toEqual({
      level: 0,
      from: 0,
      to: 99,
    });
  });

  it("точек в окне не больше maxPoints (с точностью до краёв)", () => {
    const levels = buildLodLevels(line(100_000));
    const slice = visibleSlice(levels, 0, 99_999, 400);

    expect(slice).not.toBeNull();
    expect(slice!.level).toBeGreaterThan(0);
    expect(slice!.to - slice!.from + 1).toBeLessThanOrEqual(400 * 2);
  });

  it("узкое окно — исходные точки", () => {
    const levels = buildLodLevels(line(100_000));

    expect(visibleSlice(levels, 500, 600, 400)?.level).toBe(0);
  });

  it("без данных — null", () => {
    expect(visibleSlice([line(0)], 0, 1, 10)).toBeNull();
  });
});

describe("sliceExtent", () => {
  const points = line(10, x => x * 10);

  it("по точкам внутри окна", () => {
    expect(sliceExtent(points, { level: 0, from: 2, to: 6 }, 3, 5)).toEqual([
      30, 50,
    ]);
  });

  it("окно между точками — по соседям", () => {
    expect(sliceExtent(points, { level: 0, from: 3, to: 4 }, 3.2, 3.8)).toEqual(
      [30, 40],
    );
  });
});

describe("buildGroupLodLevels", () => {
  it("одна серия — те же точки, что у buildLodLevels", () => {
    const data = line(5000, x => (x % 700 < 40 ? NaN : Math.sin(x * 1.7) * x));

    expect(buildGroupLodLevels([data], data.ys, data.ys)[0]).toEqual(
      buildLodLevels(data),
    );
  });
});

describe("диапазон", () => {
  const range: PointColumns = {
    ...line(4096, () => 10),
    bases: Float64Array.from({ length: 4096 }, (_, x) => (x === 777 ? -90 : 5)),
  };

  it("провал нижней границы виден на всех уровнях", () => {
    for (const { bases } of buildLodLevels(range)) {
      expect(Math.min(...bases!)).toBe(-90);
    }
  });

  it("экстент — по обеим границам", () => {
    expect(
      sliceExtent(range, { level: 0, from: 700, to: 800 }, 700, 800),
    ).toEqual([-90, 10]);
  });
});

describe("worklet", () => {
  it("функции объявлены как worklet", () => {
    for (const fn of [
      buildLodLevels,
      lowerBoundX,
      upperBoundX,
      nearestIndexX,
      visibleSlice,
      sliceExtent,
    ]) {
      expect(fn.toString()).toMatch(/["']worklet["']/);
    }
  });
});
