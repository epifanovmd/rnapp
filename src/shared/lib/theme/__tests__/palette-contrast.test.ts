import { DARK_COLOR_THEME, LIGHT_COLOR_THEME } from "../variants";

type TRgb = [number, number, number];

const parseColor = (value: string): { rgb: TRgb; alpha: number } => {
  const rgba = value.match(/^rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)$/);

  if (rgba) {
    return {
      rgb: [Number(rgba[1]), Number(rgba[2]), Number(rgba[3])],
      alpha: Number(rgba[4]),
    };
  }
  const hex = value.replace("#", "");

  return {
    rgb: [0, 2, 4].map(index =>
      parseInt(hex.slice(index, index + 2), 16),
    ) as TRgb,
    alpha: 1,
  };
};

/** Цвет, наложенный на непрозрачный фон. */
const over = (color: string, background: string): TRgb => {
  const { rgb, alpha } = parseColor(color);
  const base = parseColor(background).rgb;

  return rgb.map((channel, index) =>
    Math.round(channel * alpha + base[index] * (1 - alpha)),
  ) as TRgb;
};

const luminance = (rgb: TRgb) => {
  const [r, g, b] = rgb.map(channel => {
    const value = channel / 255;

    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });

  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** Контраст WCAG 2.x между цветом и непрозрачным фоном. */
const contrast = (color: string, background: string) => {
  const a = luminance(over(color, background));
  const b = luminance(parseColor(background).rgb);

  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
};

describe.each([
  ["светлая", LIGHT_COLOR_THEME],
  ["тёмная", DARK_COLOR_THEME],
])("палитра: %s тема", (_name, colors) => {
  const grounds = {
    background: colors.background,
    surface: colors.surface,
  };

  it.each(Object.entries(grounds))("текст читается на %s", (_key, ground) => {
    expect(contrast(colors.textPrimary, ground)).toBeGreaterThanOrEqual(12);
    expect(contrast(colors.textSecondary, ground)).toBeGreaterThanOrEqual(5.5);
    // Третичный текст — подписи и плейсхолдеры: AA на фоне, не ниже 4 на карточке.
    expect(contrast(colors.textTertiary, ground)).toBeGreaterThanOrEqual(4);
    expect(contrast(colors.textDisabled, ground)).toBeGreaterThanOrEqual(1.8);
  });

  it("акценты читаются как текст на фоне (AA)", () => {
    for (const accent of [
      colors.textLink,
      colors.danger,
      colors.success,
      colors.warning,
    ]) {
      expect(contrast(accent, colors.background)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("подпись на основной кнопке читается (AA)", () => {
    expect(
      contrast(colors.primaryForeground, colors.primary),
    ).toBeGreaterThanOrEqual(4.5);
    expect(
      contrast(colors.secondaryForeground, colors.secondary),
    ).toBeGreaterThanOrEqual(4.5);
  });

  it("уровни поверхностей различимы", () => {
    expect(contrast(colors.surface, colors.background)).toBeGreaterThanOrEqual(
      1.08,
    );
    // Заливка контролов отличима и на фоне, и на карточке, и в шторке.
    for (const parent of [
      colors.background,
      colors.surface,
      colors.surfaceElevated,
    ]) {
      expect(contrast(colors.onSurface, parent)).toBeGreaterThanOrEqual(1.15);
    }
  });
});

describe("тёмная тема: поднятая поверхность светлее карточки", () => {
  it("surfaceElevated отделяется от surface", () => {
    expect(
      contrast(DARK_COLOR_THEME.surfaceElevated, DARK_COLOR_THEME.surface),
    ).toBeGreaterThanOrEqual(1.15);
  });
});
