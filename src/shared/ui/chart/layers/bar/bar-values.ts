import type { BandFrame } from "../../core/bands/band-frame";
import type { LinearScale } from "../../core/scale/linear-scale";
import type { GlyphRun } from "../../core/utils/glyph-run";
import { barRect } from "./bar-layout";
import type { BarLevel } from "./bar-levels";

/** Подписи столбцов участка `[from, …]`, выровнены по индексу. */
export interface BarValues {
  from: number;
  /** `null` — у точки нет значения. */
  runs: (GlyphRun | null)[];
}

export const NO_BAR_VALUES: BarValues = { from: 0, runs: [] };

/** Подписи готовятся участками, а не на каждый сдвиг окна, столбцов. */
const VALUES_CHUNK = 16;

/** Уже этого подписи точно не помещаются, px. */
const MIN_BAND = 14;

/** Зазор подписи от столбца, px. */
const VALUE_GAP = 4;

/**
 * Участок точек, чьи подписи нужны: `"from:to"`. Пусто — столбцы слиты или
 * слишком узкие.
 */
export const barValuesKey = (frame: BandFrame): string => {
  "worklet";

  if (frame.level > 0 || frame.band < MIN_BAND || frame.to < frame.from) {
    return "";
  }

  const from = Math.floor(frame.from / VALUES_CHUNK) * VALUES_CHUNK;
  const to = Math.ceil((frame.to + 1) / VALUES_CHUNK) * VALUES_CHUNK - 1;

  return `${from}:${to}`;
};

export interface PlacedValue {
  index: number;
  x: number;
  y: number;
}

/**
 * Места подписей: у дальнего края столбца снаружи, в стопке — в середине
 * отрезка. Не помещается по ширине (в стопке — и по высоте) — подписи нет.
 */
export const placeBarValues = (
  values: BarValues,
  level: BarLevel,
  frame: BandFrame,
  xScale: LinearScale,
  yScale: LinearScale,
  baselineY: number,
  fontSize: number,
): PlacedValue[] => {
  "worklet";

  const placed: PlacedValue[] = [];

  if (frame.level > 0) {
    return placed;
  }

  // Рядом стоящие столбцы делят место точки; одиночному доступно всё.
  const available = Math.max(
    frame.width,
    frame.offset * -2 <= frame.width + 0.01 ? frame.band : frame.width,
  );

  for (let index = frame.from; index <= frame.to; index++) {
    const run = values.runs[index - values.from];
    const rect = run
      ? barRect(level, index, frame, xScale, yScale, baselineY)
      : null;

    if (!run || !rect) continue;

    const inside = level.bases !== undefined;

    if (run.width > (inside ? rect.width - 2 : available - 2)) continue;
    if (inside && rect.height < fontSize + 2) continue;

    const outside = rect.up
      ? rect.y - VALUE_GAP
      : rect.y + rect.height + fontSize;

    placed.push({
      index: index - values.from,
      x: rect.x + (rect.width - run.width) / 2,
      y: inside ? rect.y + rect.height / 2 + fontSize * 0.35 : outside,
    });
  }

  return placed;
};
