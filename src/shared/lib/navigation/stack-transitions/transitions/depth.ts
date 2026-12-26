import type {
  StackCardStyleInterpolator,
  StackNavigationOptions,
} from "@react-navigation/stack";
import { Animated } from "react-native";

import { dimBelow, interpolate, scaleBelow } from "../interpolation";
import { TRANSITION_SPEC } from "../transition-spec";

const forDepth: StackCardStyleInterpolator = ({
  current,
  next,
  inverted,
  layouts: { screen },
}) => ({
  cardStyle: {
    transform: [
      {
        translateX: Animated.multiply(
          interpolate(current.progress, [screen.width, 0]),
          inverted,
        ),
      },
      { scale: scaleBelow(next, 0.92) },
    ],
  },
  overlayStyle: { opacity: dimBelow(current.progress, next, 0.3) },
});

/** Сдвиг справа, прежний экран уменьшается и темнеет. */
export const depth: StackNavigationOptions = {
  cardStyleInterpolator: forDepth,
  gestureDirection: "horizontal",
  transitionSpec: TRANSITION_SPEC,
};
