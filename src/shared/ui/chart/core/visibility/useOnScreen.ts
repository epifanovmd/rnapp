import { useState } from "react";
import { useWindowDimensions } from "react-native";
import Animated, {
  AnimatedRef,
  measure,
  useAnimatedRef,
  useFrameCallback,
  useSharedValue,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { isOnScreen } from "./is-on-screen";

/** Как часто проверяется видимость, мс. */
const CHECK_INTERVAL = 100;

/** Виден ли элемент в окне; до первого измерения — виден. */
export const useOnScreen = (): {
  ref: AnimatedRef<Animated.View>;
  onScreen: boolean;
} => {
  const ref = useAnimatedRef<Animated.View>();
  const { width, height } = useWindowDimensions();
  const [onScreen, setOnScreen] = useState(true);
  const current = useSharedValue(true);
  const checkedAt = useSharedValue(0);

  useFrameCallback(({ timestamp }) => {
    if (timestamp - checkedAt.value < CHECK_INTERVAL) return;

    checkedAt.value = timestamp;

    const frame = measure(ref);

    if (!frame) return;

    const next = isOnScreen(frame, width, height);

    if (next !== current.value) {
      current.value = next;
      scheduleOnRN(setOnScreen, next);
    }
  });

  return { ref, onScreen };
};
