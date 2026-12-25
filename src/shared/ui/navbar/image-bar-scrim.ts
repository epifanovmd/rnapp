import type { TColorTheme } from "@shared/lib/theme";

/** Затемнение картинки `ImageBar`. */
export interface IImageBarScrimOptions {
  /** Цвет: токен темы или значение. По умолчанию чёрный. */
  color?: keyof TColorTheme | (string & {});
  /**
   * Плотность 0..1: число — ровное затемнение, массив — градиент сверху вниз
   * с равным шагом. По умолчанию `[0.6, 0.35, 0.2]`.
   */
  opacity?: number | number[];
}

/** `true` — затемнение по умолчанию, `false` — без него, объект — настройка. */
export type TImageBarScrim = boolean | IImageBarScrimOptions;

export interface IImageBarScrimStop {
  /** Место от верха картинки, 0..1. */
  offset: number;
  opacity: number;
}

const DEFAULT_OPACITY = [0.6, 0.35, 0.2];

/** Точки градиента: одиночное значение — ровная заливка, пустой массив — без затемнения. */
export const resolveScrimStops = (
  opacity: IImageBarScrimOptions["opacity"] = DEFAULT_OPACITY,
): IImageBarScrimStop[] => {
  const values = typeof opacity === "number" ? [opacity] : opacity;

  return values.map((value, index) => ({
    offset: values.length > 1 ? index / (values.length - 1) : 0,
    opacity: value,
  }));
};

/** Цвет затемнения: токен темы → значение, без него — чёрный. */
export const resolveScrimColor = (
  color: IImageBarScrimOptions["color"],
  colors: TColorTheme,
): string => {
  if (color === undefined) return colors.black;

  return color in colors ? colors[color as keyof TColorTheme] : color;
};
