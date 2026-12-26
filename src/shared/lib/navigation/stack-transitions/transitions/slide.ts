import {
  CardStyleInterpolators,
  type StackNavigationOptions,
} from "@react-navigation/stack";

import { TRANSITION_SPEC } from "../transition-spec";

/** Сдвиг справа, прежний экран уходит следом на треть. */
export const slide: StackNavigationOptions = {
  cardStyleInterpolator: CardStyleInterpolators.forHorizontalIOS,
  gestureDirection: "horizontal",
  transitionSpec: TRANSITION_SPEC,
};
