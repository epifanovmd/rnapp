import type { TColorTheme } from "@shared/lib/theme";

/** Оформление графика по умолчанию для всех слоёв; пропсы слоя важнее. */
export interface ChartTheme {
  gridColor: string;
  /** Линии осей и засечки. */
  axisColor: string;
  /** Подписи осей, маркеров и значений. */
  labelColor: string;
  crosshairColor: string;
  /** Фон тултипа и чипов перекрестия. */
  tooltipBackground: string;
  tooltipTextColor: string;
  /** Текущее значение, выделенный диапазон, рамка навигатора. */
  accentColor: string;
  /** Текст поверх `accentColor`. */
  accentTextColor: string;
  /** Рост, падение и отсутствие изменений — тренд и свечи. */
  upColor: string;
  downColor: string;
  flatColor: string;
  /** Передаётся в matchFont. */
  fontFamily: string;
  /** Подписи осей и чипов, px; тултип — на 1 крупнее. */
  fontSize: number;
}

/** Оформление из темы приложения. */
export const createChartTheme = (colors: TColorTheme): ChartTheme => ({
  gridColor: colors.slate200,
  axisColor: colors.slate400,
  labelColor: colors.textTertiary,
  crosshairColor: colors.slate400,
  tooltipBackground: "rgba(15, 23, 42, 0.92)",
  tooltipTextColor: colors.white,
  accentColor: colors.blue500,
  accentTextColor: colors.white,
  upColor: colors.green500,
  downColor: colors.red500,
  flatColor: colors.textTertiary,
  fontFamily: "System",
  fontSize: 11,
});
