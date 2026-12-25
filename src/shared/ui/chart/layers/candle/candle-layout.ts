import type { BandFrame } from "../../core/bands/band-frame";
import { LinearScale, scaleToRange } from "../../core/scale/linear-scale";
import type { CandleLevel } from "./candle-levels";

/**
 * Вид свечи: `"candle"` — тело и тени, `"hollow"` — растущая контуром,
 * `"ohlc"` — черта с засечками открытия и закрытия.
 */
export type CandleVariant = "candle" | "hollow" | "ohlc";

export interface CandleRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface CandleShape {
  /** Закрытие не ниже открытия. */
  isUp: boolean;
  /** Из чего складывается свеча. */
  rects: CandleRect[];
  /** Вырез тела — у контурной свечи. */
  hole: CandleRect | null;
}

/** Тело тоньше этого не бывает: свеча без движения видна чертой, px. */
const MIN_BODY_HEIGHT = 1;

/** Свеча прямоугольниками в пикселях; `null` — данных нет. */
export const candleShape = (
  level: CandleLevel,
  index: number,
  frame: BandFrame,
  xScale: LinearScale,
  yScale: LinearScale,
  variant: CandleVariant,
  lineWidth: number,
): CandleShape | null => {
  "worklet";

  const close = level.closes[index];

  if (close === undefined || Number.isNaN(close)) {
    return null;
  }

  const open = level.opens[index];
  const isUp = close >= open;
  const center = scaleToRange(xScale, level.xs[index]);
  const openY = scaleToRange(yScale, open);
  const closeY = scaleToRange(yScale, close);
  const highY = scaleToRange(yScale, level.highs[index]);
  const lowY = scaleToRange(yScale, level.lows[index]);
  const top = Math.min(highY, lowY);
  const bottom = Math.max(highY, lowY);
  const wickX = center - lineWidth / 2;
  const left = center + frame.offset;

  if (variant === "ohlc") {
    const tick = Math.max(frame.width / 2, lineWidth);

    return {
      isUp,
      rects: [
        { x: wickX, y: top, width: lineWidth, height: bottom - top },
        {
          x: center - tick,
          y: openY - lineWidth / 2,
          width: tick,
          height: lineWidth,
        },
        {
          x: center,
          y: closeY - lineWidth / 2,
          width: tick,
          height: lineWidth,
        },
      ],
      hole: null,
    };
  }

  const bodyHeight = Math.max(Math.abs(closeY - openY), MIN_BODY_HEIGHT);
  const bodyY = (openY + closeY - bodyHeight) / 2;
  const body = { x: left, y: bodyY, width: frame.width, height: bodyHeight };
  const hole =
    variant === "hollow" &&
    isUp &&
    body.width > lineWidth * 2 &&
    body.height > lineWidth * 2
      ? {
          x: body.x + lineWidth,
          y: body.y + lineWidth,
          width: body.width - lineWidth * 2,
          height: body.height - lineWidth * 2,
        }
      : null;

  return {
    isUp,
    // Тени — отдельно сверху и снизу: сквозь контурное тело не просвечивают.
    rects: [
      { x: wickX, y: top, width: lineWidth, height: bodyY - top },
      body,
      {
        x: wickX,
        y: bodyY + bodyHeight,
        width: lineWidth,
        height: bottom - bodyY - bodyHeight,
      },
    ].filter(rect => rect.height > 0),
    hole,
  };
};
