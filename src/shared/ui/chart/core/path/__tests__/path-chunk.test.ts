import type { PointColumns } from "../../data/point-columns";
import { createLinearScale, scaleToRange } from "../../scale/linear-scale";
import {
  chunkMatrix,
  decodePathChunk,
  encodePathChunk,
  normalizeChunk,
  resolvePathChunk,
} from "../path-chunk";

describe("resolvePathChunk", () => {
  it("накрывает видимый срез и не выходит за данные", () => {
    for (let from = 0; from < 1000; from += 37) {
      const slice = { level: 2, from, to: Math.min(from + 333, 1199) };
      const chunk = resolvePathChunk(slice, 1200);

      expect(chunk.level).toBe(2);
      expect(chunk.from).toBeLessThanOrEqual(slice.from);
      expect(chunk.to).toBeGreaterThanOrEqual(slice.to);
      expect(chunk.from).toBeGreaterThanOrEqual(0);
      expect(chunk.to).toBeLessThanOrEqual(1199);
    }
  });

  it("прокрутка на сотни точек меняет участок единицы раз", () => {
    const keys = new Set<string>();

    for (let from = 0; from < 600; from++) {
      keys.add(
        encodePathChunk(
          resolvePathChunk({ level: 0, from, to: from + 300 }, 10_000),
        ),
      );
    }

    expect(keys.size).toBeLessThanOrEqual(6);
  });

  it("запас ограничен: не больше трёх видимых срезов", () => {
    for (let count = 64; count < 2000; count += 61) {
      const chunk = resolvePathChunk(
        { level: 0, from: 5000, to: 5000 + count - 1 },
        1_000_000,
      );

      expect(chunk.to - chunk.from + 1).toBeLessThanOrEqual(count * 3 + 1);
    }
  });
});

describe("encodePathChunk / decodePathChunk", () => {
  it("туда и обратно", () => {
    const chunk = { level: 3, from: 128, to: 511 };

    expect(decodePathChunk(encodePathChunk(chunk))).toEqual(chunk);
  });

  it("пустой ключ — участка нет", () => {
    expect(decodePathChunk("")).toBeNull();
  });
});

describe("normalizeChunk + chunkMatrix", () => {
  const START = 1_766_000_000_000;
  const columns: PointColumns = {
    xs: Float64Array.from({ length: 50 }, (_, index) => START + index * 60_000),
    ys: Float64Array.from({ length: 50 }, (_, index) => Math.sin(index) * 40),
  };

  const project = (
    from: number,
    to: number,
    xScale: ReturnType<typeof createLinearScale>,
    yScale: ReturnType<typeof createLinearScale>,
  ) => {
    const { points, frame } = normalizeChunk(columns, from, to);
    const m = chunkMatrix(frame, xScale, yScale);

    return Array.from(points.xs, (u, index) => [
      m[0] * u + m[2],
      m[4] * points.ys[index] + m[5],
    ]);
  };

  it("через матрицу — те же пиксели, что и по шкалам", () => {
    const xScale = createLinearScale(
      [columns.xs[12], columns.xs[30]],
      [52, 380],
    );
    const yScale = createLinearScale([-50, 50], [280, 16]);

    project(10, 40, xScale, yScale).forEach(([x, y], offset) => {
      expect(x).toBeCloseTo(scaleToRange(xScale, columns.xs[10 + offset]), 4);
      expect(y).toBeCloseTo(scaleToRange(yScale, columns.ys[10 + offset]), 4);
    });
  });

  it("развёрнутые оси", () => {
    const xScale = createLinearScale(
      [columns.xs[0], columns.xs[49]],
      [380, 52],
    );
    const yScale = createLinearScale([-50, 50], [16, 280]);

    project(0, 49, xScale, yScale).forEach(([x, y], index) => {
      expect(x).toBeCloseTo(scaleToRange(xScale, columns.xs[index]), 4);
      expect(y).toBeCloseTo(scaleToRange(yScale, columns.ys[index]), 4);
    });
  });

  it("координаты — в долях, влезают в 32 бита", () => {
    const { points, frame } = normalizeChunk(columns, 5, 45);

    expect(points.xs[0]).toBe(0);
    expect(points.xs[40]).toBe(1);
    expect(frame.x0).toBe(columns.xs[5]);
    for (const value of [...points.xs, ...points.ys]) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThanOrEqual(1);
    }
  });

  it("одна точка и плоская серия — без деления на ноль", () => {
    const flat: PointColumns = {
      xs: Float64Array.of(1, 2, 3),
      ys: Float64Array.of(7, 7, 7),
    };

    expect(normalizeChunk(flat, 0, 2).points.ys).toEqual(new Float64Array(3));
    expect(normalizeChunk(flat, 1, 1).frame).toMatchObject({
      width: 1,
      height: 1,
    });
  });
});

describe("worklet", () => {
  it("функции объявлены как worklet", () => {
    for (const fn of [
      resolvePathChunk,
      encodePathChunk,
      decodePathChunk,
      normalizeChunk,
      chunkMatrix,
    ]) {
      expect(fn.toString()).toMatch(/["']worklet["']/);
    }
  });
});
