import type {
  StackCardStyleInterpolator,
  StackNavigationOptions,
} from "@react-navigation/stack";
import { Animated } from "react-native";

import { fadeIn, interpolate } from "../interpolation";
import { TRANSITION_SPEC } from "../transition-spec";

/** Сдвиг открывающегося экрана, px. */
const SHIFT = 72;

const forFadeShift: StackCardStyleInterpolator = ({ current, inverted }) => ({
  cardStyle: {
    opacity: fadeIn(current.progress, 0.7),
    transform: [
      {
        translateX: Animated.multiply(
          interpolate(current.progress, [SHIFT, 0]),
          inverted,
        ),
      },
    ],
  },
});

/** Короткий сдвиг с проявлением. */
export const fadeShift: StackNavigationOptions = {
  cardStyleInterpolator: forFadeShift,
  gestureDirection: "horizontal",
  transitionSpec: TRANSITION_SPEC,
};
