import { niceStep } from "../ticks/nice-ticks";

/** Домен оси, поделённый на равные «круглые» интервалы. */
export interface AxisDivisions {
  min: number;
  max: number;
  /** Число интервалов. */
  count: number;
}

const EDGE_EPSILON = 1e-9;

/** Значение, кратное шагу, без хвостов плавающей точки. */
const multipleOf = (step: number, index: number): number => {
  "worklet";

  return Number((step * index).toPrecision(12));
};

/** «Круглые» интервалы, накрывающие `[min, max]`; `null` — размаха нет. */
export const niceDivisions = (
  min: number,
  max: number,
  tickCount: number,
): AxisDivisions | null => {
  "worklet";

  const step = niceStep(max - min, tickCount);

  if (step === 0) {
    return null;
  }

  const low = Math.floor(min / step + EDGE_EPSILON);
  const high = Math.ceil(max / step - EDGE_EPSILON);

  return {
    min: multipleOf(step, low),
    max: multipleOf(step, high),
    count: high - low,
  };
};

/**
 * Ровно `count` «круглых» интервалов, накрывающих `[min, max]`, — чтобы
 * деления совпали с другой осью. Лишнее место делится поровну сверху и снизу,
 * но через ноль домен не переходит, если данные его не пересекают.
 */
export const alignDivisions = (
  min: number,
  max: number,
  count: number,
): AxisDivisions | null => {
  "worklet";

  let step = niceStep(max - min, count);

  if (step === 0) {
    return null;
  }

  let low = Math.floor(min / step + EDGE_EPSILON);
  let high = Math.ceil(max / step - EDGE_EPSILON);

  while (high - low > count) {
    // Следующий «круглый» шаг.
    step = niceStep(step * 1.01, 1);
    low = Math.floor(min / step + EDGE_EPSILON);
    high = Math.ceil(max / step - EDGE_EPSILON);
  }

  low -= Math.floor((count - (high - low)) / 2);
  if (min >= 0) low = Math.max(low, 0);
  if (max <= 0) low = Math.min(low, -count);

  return {
    min: multipleOf(step, low),
    max: multipleOf(step, low + count),
    count,
  };
};

/** Деления по границам интервалов — не чаще `tickCount` интервалов на домен. */
export const divisionValues = (
  { min, max, count }: AxisDivisions,
  tickCount: number,
): number[] => {
  "worklet";

  const stride = Math.max(Math.ceil(count / Math.max(tickCount, 1)), 1);
  const values: number[] = [];

  for (let index = 0; index <= count; index += stride) {
    values.push(Number((min + ((max - min) * index) / count).toPrecision(12)));
  }

  return values;
};
