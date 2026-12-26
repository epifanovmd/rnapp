import type {
  StackCardStyleInterpolator,
  StackNavigationOptions,
} from "@react-navigation/stack";

import { fadeIn, interpolate, scaleBelow } from "../interpolation";
import { TRANSITION_SPEC } from "../transition-spec";

const forZoom: StackCardStyleInterpolator = ({ current, next }) => ({
  cardStyle: {
    opacity: fadeIn(current.progress, 0.6),
    transform: [
      { scale: interpolate(current.progress, [0.88, 1]) },
      { scale: scaleBelow(next, 1.06) },
    ],
  },
  overlayStyle: { opacity: interpolate(current.progress, [0, 0.15]) },
});

/** Проявление с увеличением, прежний экран слегка приближается. */
export const zoom: StackNavigationOptions = {
  cardStyleInterpolator: forZoom,
  gestureDirection: "horizontal",
  transitionSpec: TRANSITION_SPEC,
};
