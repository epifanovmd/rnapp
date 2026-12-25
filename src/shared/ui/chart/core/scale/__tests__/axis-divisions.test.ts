import {
  alignDivisions,
  divisionValues,
  niceDivisions,
} from "../axis-divisions";

describe("niceDivisions", () => {
  it("круглые интервалы вокруг размаха", () => {
    expect(niceDivisions(3, 1040, 5)).toEqual({ min: 0, max: 1250, count: 5 });
  });

  it("без размаха — null", () => {
    expect(niceDivisions(5, 5, 5)).toBeNull();
  });
});

describe("alignDivisions", () => {
  it("число интервалов — заданное, данные накрыты, шаг круглый", () => {
    for (const count of [2, 3, 4, 5, 6, 7]) {
      for (const [min, max] of [
        [2.3, 4.1],
        [0.0013, 0.0047],
        [-35, 12],
        [980, 1020],
        [-9, -2],
      ]) {
        const divisions = alignDivisions(min, max, count);

        expect(divisions).not.toBeNull();

        const step = (divisions!.max - divisions!.min) / count;
        const mantissa =
          step / Math.pow(10, Math.floor(Math.log10(step) + 1e-9));

        expect(divisions!.count).toBe(count);
        expect(divisions!.min).toBeLessThanOrEqual(min);
        expect(divisions!.max).toBeGreaterThanOrEqual(max);
        expect(
          [1, 2, 2.5, 5].some(nice => Math.abs(nice - mantissa) < 1e-6),
        ).toBe(true);
      }
    }
  });

  it("через ноль не переходит, если данные по одну сторону", () => {
    expect(alignDivisions(0.2, 0.9, 7)!.min).toBeGreaterThanOrEqual(0);
    expect(alignDivisions(-0.9, -0.2, 7)!.max).toBeLessThanOrEqual(0);
  });

  it("лишнее место — поровну с обеих сторон", () => {
    expect(alignDivisions(41, 59, 6)).toEqual({ min: 35, max: 65, count: 6 });
  });
});

describe("divisionValues", () => {
  it("на каждой границе или через одну, если интервалов больше", () => {
    const divisions = { min: 2, max: 4.5, count: 5 };

    expect(divisionValues(divisions, 5)).toEqual([2, 2.5, 3, 3.5, 4, 4.5]);
    expect(divisionValues(divisions, 4)).toEqual([2, 3, 4]);
  });

  it("одинаковое число интервалов — деления осей на одних долях", () => {
    const left = { min: 0, max: 1250, count: 5 };
    const right = alignDivisions(2.3, 4.1, left.count)!;
    const shares = ({ min, max }: typeof left, values: number[]) =>
      values.map(value => (value - min) / (max - min));

    shares(right, divisionValues(right, 4)).forEach((share, index) => {
      expect(share).toBeCloseTo(
        shares(left, divisionValues(left, 4))[index],
        9,
      );
    });
  });
});

describe("worklet", () => {
  it("функции объявлены как worklet", () => {
    for (const fn of [niceDivisions, alignDivisions, divisionValues]) {
      expect(fn.toString()).toMatch(/["']worklet["']/);
    }
  });
});
