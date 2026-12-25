import type { PointColumns } from "../data/point-columns";

/**
 * Форма линии: отрезки, сглаженная или ступени — значение держится до
 * следующей точки.
 */
export type CurveType = "linear" | "smooth" | "step";

/** Приёмник команд пути — `SkPathBuilder` или его замена в тесте. */
export interface CurveSink {
  moveTo: (x: number, y: number) => unknown;
  lineTo: (x: number, y: number) => unknown;
  cubicTo: (
    c1x: number,
    c1y: number,
    c2x: number,
    c2y: number,
    x: number,
    y: number,
  ) => unknown;
}

const sign = (value: number): number => {
  "worklet";

  return value < 0 ? -1 : 1;
};

/** Наклон во внутренней точке (Fritsch–Carlson): у экстремума — 0, без перелёта. */
const interiorSlope = (
  h0: number,
  h1: number,
  s0: number,
  s1: number,
): number => {
  "worklet";

  const p = h0 + h1 ? (s0 * h1 + s1 * h0) / (h0 + h1) : 0;
  const slope =
    (sign(s0) + sign(s1)) *
    Math.min(Math.abs(s0), Math.abs(s1), 0.5 * Math.abs(p));

  return Number.isFinite(slope) ? slope : 0;
};

/**
 * Монотонная кубическая кривая по X (как `d3.curveMonotoneX`): опорные
 * точки сегмента — на трети его ширины, наклоны ограничены, поэтому кривая
 * не разворачивается по X (нет петель при неравномерном шаге) и не
 * перелетает значения соседних точек (нет провала ниже нуля). Наклоны
 * масштабируются вместе с осями — кривую можно построить в долях и растянуть
 * матрицей. Наклоны считаются на ходу, без промежуточных массивов.
 */
const traceMonotone = (sink: CurveSink, { xs, ys }: PointColumns): void => {
  "worklet";

  const last = xs.length - 1;
  let h = xs[1] - xs[0];
  let s = h ? (ys[1] - ys[0]) / h : 0;
  let nextH = xs[2] - xs[1];
  let nextS = nextH ? (ys[2] - ys[1]) / nextH : 0;
  let nextSlope = interiorSlope(h, nextH, s, nextS);
  // На краю — по соседнему наклону, как у d3.
  let slope = h ? (3 * s) / 2 - nextSlope / 2 : nextSlope;

  for (let index = 0; index < last; index++) {
    const x = xs[index + 1];
    const y = ys[index + 1];
    const third = h / 3;

    sink.cubicTo(
      xs[index] + third,
      ys[index] + third * slope,
      x - third,
      y - third * nextSlope,
      x,
      y,
    );

    slope = nextSlope;
    h = nextH;
    s = nextS;

    if (index + 3 <= last) {
      nextH = xs[index + 3] - xs[index + 2];
      nextS = nextH ? (ys[index + 3] - ys[index + 2]) / nextH : 0;
      nextSlope = interiorSlope(h, nextH, s, nextS);
    } else {
      nextSlope = h ? (3 * s) / 2 - slope / 2 : slope;
    }
  }
};

/**
 * Линия через точки: отрезками или сглаженная монотонной кривой. Меньше
 * трёх точек — всегда отрезками; одиночная точка — отрезком нулевой длины,
 * круглый конец линии рисует её точкой.
 */
export const traceCurve = (
  sink: CurveSink,
  points: PointColumns,
  curve: CurveType,
): void => {
  "worklet";

  const { xs, ys } = points;

  if (xs.length === 0) return;

  sink.moveTo(xs[0], ys[0]);

  if (xs.length === 1) {
    sink.lineTo(xs[0], ys[0]);

    return;
  }

  if (curve === "smooth" && xs.length > 2) {
    traceMonotone(sink, points);

    return;
  }

  for (let index = 1; index < xs.length; index++) {
    if (curve === "step") {
      // Справа налево (низ стопки) ступени те же: сначала подъём, потом полка.
      const isForward = xs[index] >= xs[index - 1];

      sink.lineTo(
        xs[isForward ? index : index - 1],
        ys[isForward ? index - 1 : index],
      );
    }
    sink.lineTo(xs[index], ys[index]);
  }
};
