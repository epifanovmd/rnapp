import type { PointColumns } from "../../data/point-columns";
import { CurveType, traceCurve } from "../trace-curve";

interface Segment {
  c1x: number;
  c1y: number;
  c2x: number;
  c2y: number;
  x: number;
  y: number;
}

const columns = (points: [number, number][]): PointColumns => ({
  xs: Float64Array.from(points, ([x]) => x),
  ys: Float64Array.from(points, ([, y]) => y),
});

/** Команды пути вместо Skia. */
const trace = (points: PointColumns, curve: CurveType) => {
  const moves: [number, number][] = [];
  const lines: [number, number][] = [];
  const segments: Segment[] = [];

  traceCurve(
    {
      moveTo: (x, y) => moves.push([x, y]),
      lineTo: (x, y) => lines.push([x, y]),
      cubicTo: (c1x, c1y, c2x, c2y, x, y) =>
        segments.push({ c1x, c1y, c2x, c2y, x, y }),
    },
    points,
    curve,
  );

  return { moves, lines, segments };
};

/** Неравномерный шаг: пауза в данных, затем точки раз в секунду — так было с петлёй. */
const UNEVEN = columns([
  [0, 400],
  [700, 50],
  [710, 0],
  [720, 300],
  [730, 0],
]);

describe("traceCurve: smooth", () => {
  it("опорные точки не выходят за соседей по X — нет петель", () => {
    trace(UNEVEN, "smooth").segments.forEach((segment, index) => {
      for (const x of [segment.c1x, segment.c2x]) {
        expect(x).toBeGreaterThanOrEqual(UNEVEN.xs[index]);
        expect(x).toBeLessThanOrEqual(UNEVEN.xs[index + 1]);
      }
    });
  });

  it("не перелетает значения соседних точек — нет провала ниже нуля", () => {
    trace(UNEVEN, "smooth").segments.forEach((segment, index) => {
      const low = Math.min(UNEVEN.ys[index], UNEVEN.ys[index + 1]);
      const high = Math.max(UNEVEN.ys[index], UNEVEN.ys[index + 1]);

      for (const y of [segment.c1y, segment.c2y]) {
        expect(y).toBeGreaterThanOrEqual(low - 1e-9);
        expect(y).toBeLessThanOrEqual(high + 1e-9);
      }
    });
  });

  it("сегмент на каждую пару точек, конец — в следующей точке", () => {
    const { moves, segments } = trace(UNEVEN, "smooth");

    expect(moves).toEqual([[0, 400]]);
    expect(segments).toHaveLength(UNEVEN.xs.length - 1);
    expect(segments.at(-1)).toMatchObject({ x: 730, y: 0 });
  });

  it("локальный экстремум — горизонтальная касательная", () => {
    const { segments } = trace(
      columns([
        [0, 0],
        [10, 10],
        [20, 0],
      ]),
      "smooth",
    );

    expect(segments[0].c2y).toBe(10);
    expect(segments[1].c1y).toBe(10);
  });

  it("касательные соседних сегментов совпадают — без изломов", () => {
    const { segments } = trace(
      columns([
        [0, 0],
        [10, 4],
        [15, 9],
        [30, 11],
        [32, 30],
      ]),
      "smooth",
    );

    for (let index = 1; index < segments.length; index++) {
      const before = segments[index - 1];
      const after = segments[index];
      const incoming = (before.y - before.c2y) / (before.x - before.c2x);
      const outgoing = (after.c1y - before.y) / (after.c1x - before.x);

      expect(outgoing).toBeCloseTo(incoming, 9);
    }
  });

  it("масштаб осей масштабирует кривую — её можно растянуть матрицей", () => {
    const kx = 0.25;
    const ky = -3;
    const scaled = trace(
      {
        xs: UNEVEN.xs.map(x => x * kx + 7),
        ys: UNEVEN.ys.map(y => y * ky + 100),
      },
      "smooth",
    ).segments;

    trace(UNEVEN, "smooth").segments.forEach((segment, index) => {
      expect(scaled[index].c1x).toBeCloseTo(segment.c1x * kx + 7, 6);
      expect(scaled[index].c1y).toBeCloseTo(segment.c1y * ky + 100, 6);
      expect(scaled[index].c2x).toBeCloseTo(segment.c2x * kx + 7, 6);
      expect(scaled[index].c2y).toBeCloseTo(segment.c2y * ky + 100, 6);
    });
  });

  it("меньше трёх точек — отрезком", () => {
    const { lines, segments } = trace(
      columns([
        [0, 0],
        [1, 1],
      ]),
      "smooth",
    );

    expect(segments).toEqual([]);
    expect(lines).toEqual([[1, 1]]);
  });
});

describe("traceCurve: step", () => {
  const steps = columns([
    [0, 1],
    [10, 5],
    [20, 2],
  ]);

  it("значение держится до следующей точки", () => {
    expect(trace(steps, "step").lines).toEqual([
      [10, 1],
      [10, 5],
      [20, 5],
      [20, 2],
    ]);
  });

  it("обратный обход — те же ступени: края стопки встык", () => {
    const reversed = {
      xs: steps.xs.slice().reverse(),
      ys: steps.ys.slice().reverse(),
    };

    expect(trace(reversed, "step").lines).toEqual([
      [20, 5],
      [10, 5],
      [10, 1],
      [0, 1],
    ]);
  });
});

describe("traceCurve: linear", () => {
  it("отрезок до каждой следующей точки", () => {
    expect(trace(UNEVEN, "linear").lines).toHaveLength(4);
  });

  it("без точек — ни одной команды", () => {
    expect(trace(columns([]), "linear")).toEqual({
      moves: [],
      lines: [],
      segments: [],
    });
  });

  it("объявлен как worklet", () => {
    expect(traceCurve.toString()).toMatch(/["']worklet["']/);
  });
});
