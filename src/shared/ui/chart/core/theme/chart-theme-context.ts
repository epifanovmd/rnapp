import { useTheme } from "@shared/lib/theme";
import { createContext, useContext, useMemo } from "react";

import { ChartTheme, createChartTheme } from "./chart-theme";

export const ChartThemeContext = createContext<ChartTheme | null>(null);

/** Оформление графика внутри `<Chart>`. */
export const useChartTheme = (): ChartTheme => {
  const context = useContext(ChartThemeContext);

  if (!context) {
    throw new Error("useChartTheme must be used inside <Chart>.");
  }

  return context;
};

/** Тема приложения с правками графика; `overrides` — мемоизированный. */
export const useResolvedChartTheme = (
  overrides?: Partial<ChartTheme>,
): ChartTheme => {
  const { colors } = useTheme();

  return useMemo(
    () => ({ ...createChartTheme(colors), ...overrides }),
    [colors, overrides],
  );
};
