import { createContext, useContext } from "react";
import type { SharedValue } from "react-native-reanimated";

import type { ChartTap } from "../interaction/useChartTap";

/** Координаты касаний (основное + второе). */
export interface ChartGestureContextValue {
  touchX: SharedValue<number>;
  touchY: SharedValue<number>;
  isActive: SharedValue<boolean>;
  touchX2: SharedValue<number>;
  touchY2: SharedValue<number>;
  isSecondActive: SharedValue<boolean>;
  /** Последнее нажатие — см. `useChartTapEffect`. */
  tap: SharedValue<ChartTap | null>;
}

export const ChartGestureContext =
  createContext<ChartGestureContextValue | null>(null);

export const useChartGesture = (): ChartGestureContextValue => {
  const context = useContext(ChartGestureContext);

  if (!context) {
    throw new Error("useChartGesture must be used inside <Chart>.");
  }

  return context;
};
