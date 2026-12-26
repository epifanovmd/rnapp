import { Animated } from "react-native";

import type {
  TNextScreen,
  TTransitionProgress,
} from "./stack-transition.types";

export const interpolate = (
  progress: TTransitionProgress,
  outputRange: [number, number],
) =>
  progress.interpolate({
    inputRange: [0, 1],
    outputRange,
    extrapolate: "clamp",
  });

/** Прозрачность набирается к доле `end` перехода, дальше экран непрозрачен. */
export const fadeIn = (progress: TTransitionProgress, end: number) =>
  progress.interpolate({
    inputRange: [0, end, 1],
    outputRange: [0, 1, 1],
    extrapolate: "clamp",
  });

/** Масштаб экрана под открывающимся; у верхнего экрана — 1. */
export const scaleBelow = (next: TNextScreen, to: number) =>
  next ? interpolate(next.progress, [1, to]) : 1;

/** Доля перехода, за которую подложка становится сплошной. */
const BACKDROP_EDGE = 0.001;

/**
 * Затемнение под экраном. Когда экран сам уменьшается под следующим,
 * подложка сплошная: стек прикрепляет на время анимации и более глубокие
 * экраны, и по краям был бы виден один из них.
 */
export const dimBelow = (
  progress: TTransitionProgress,
  next: TNextScreen,
  opacity: number,
) => {
  const dim = interpolate(progress, [0, opacity]);

  return next
    ? Animated.add(
        dim,
        next.progress.interpolate({
          inputRange: [0, BACKDROP_EDGE, 1],
          outputRange: [0, 1 - opacity, 1 - opacity],
          extrapolate: "clamp",
        }),
      )
    : dim;
};
