import type { PointColumns } from "./point-columns";

/** Как складываются серии одного `stack`: значения или доли от суммы, %. */
export type StackMode = "normal" | "percent";

/** Ряды X совпадают — точки серий соответствуют друг другу по индексу. */
export const sameXs = (a: Float64Array, b: Float64Array): boolean =>
  a.length === b.length && a.every((x, index) => x === b[index]);

/** Место каждой точки в общем ряду X; ряды одинаковы — её же индекс. */
const createSlots = (group: PointColumns[]) => {
  const [first, ...rest] = group;

  if (rest.every(item => sameXs(first.xs, item.xs))) {
    return {
      count: first.xs.length,
      slotOf: (_: number, index: number) => index,
    };
  }

  const slots = new Map<number, number>();

  for (const { xs } of group) {
    for (const x of xs) {
      if (!slots.has(x)) slots.set(x, slots.size);
    }
  }

  return {
    count: slots.size,
    slotOf: (x: number) => slots.get(x) ?? 0,
  };
};

/** Огибающая стопки: крайние значения всех серий в каждой точке. */
export const stackEnvelope = (
  group: PointColumns[],
): { lows: Float64Array; highs: Float64Array } => {
  const lows = new Float64Array(group[0].ys.length).fill(NaN);
  const highs = lows.slice();

  for (const { ys } of group) {
    for (let index = 0; index < ys.length; index++) {
      const y = ys[index];

      if (Number.isNaN(y)) continue;
      if (!(lows[index] <= y)) lows[index] = y;
      if (!(highs[index] >= y)) highs[index] = y;
    }
  }

  return { lows, highs };
};

/**
 * Складывает серии по порядку: `bases` — низ отрезка точки, `ys` — верх.
 * Отрицательные значения копятся вниз отдельно от положительных, разрыв
 * остаётся разрывом и сумму не меняет.
 */
export const stackColumns = (
  group: PointColumns[],
  mode: StackMode,
): PointColumns[] => {
  if (group.length === 0) return [];

  const { count, slotOf } = createSlots(group);
  const totals = new Float64Array(count);

  if (mode === "percent") {
    for (const { xs, ys } of group) {
      for (let index = 0; index < xs.length; index++) {
        if (!Number.isNaN(ys[index])) {
          totals[slotOf(xs[index], index)] += Math.abs(ys[index]);
        }
      }
    }
  }

  const positive = new Float64Array(count);
  const negative = new Float64Array(count);

  return group.map(({ xs, ys }) => {
    const bases = new Float64Array(xs.length);
    const tops = new Float64Array(xs.length);

    for (let index = 0; index < xs.length; index++) {
      const slot = slotOf(xs[index], index);
      const value =
        mode === "percent"
          ? (ys[index] / (totals[slot] || 1)) * 100
          : ys[index];
      const running = value < 0 ? negative : positive;

      bases[index] = running[slot];
      tops[index] = running[slot] + value;

      if (!Number.isNaN(value)) running[slot] = tops[index];
    }

    return { xs, ys: tops, bases };
  });
};
