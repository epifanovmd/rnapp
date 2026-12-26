import { TransitionSpecs } from "@react-navigation/stack";
import { Easing } from "react-native";

import type { TTransitionSpec } from "./stack-transition.types";

/**
 * Общий тайминг переходов. Открытие — кривая с медленным стартом: монтаж
 * экрана не виден рывком. Закрытие — пружина: она продолжает скорость пальца
 * после свайпа «назад», timing начинал бы движение с нуля.
 */
export const TRANSITION_SPEC: TTransitionSpec = {
  open: {
    animation: "timing",
    config: { duration: 380, easing: Easing.bezier(0.4, 0, 0.2, 1) },
  },
  close: TransitionSpecs.TransitionIOSSpec,
};
