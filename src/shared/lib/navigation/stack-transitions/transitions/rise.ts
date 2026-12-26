import type {
  StackCardStyleInterpolator,
  StackNavigationOptions,
} from "@react-navigation/stack";

import { dimBelow, interpolate, scaleBelow } from "../interpolation";
import { TRANSITION_SPEC } from "../transition-spec";

const forRise: StackCardStyleInterpolator = ({
  current,
  next,
  layouts: { screen },
}) => ({
  cardStyle: {
    transform: [
      { translateY: interpolate(current.progress, [screen.height, 0]) },
      { scale: scaleBelow(next, 0.94) },
    ],
  },
  overlayStyle: { opacity: dimBelow(current.progress, next, 0.35) },
});

/** Подъём снизу; закрывается свайпом вниз от шапки. */
export const rise: StackNavigationOptions = {
  cardStyleInterpolator: forRise,
  gestureDirection: "vertical",
  transitionSpec: TRANSITION_SPEC,
};
