import { useCallback, useLayoutEffect, useState } from "react";
import { useWindowDimensions, View } from "react-native";
import {
  AnimatedRef,
  measure,
  useAnimatedRef,
  useFrameCallback,
  useSharedValue,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { isOnScreen } from "./is-on-screen";

/** Как часто проверяется видимость, мс. */
const CHECK_INTERVAL = 33;

export interface Visibility {
  /** Сейчас виден. */
  onScreen: boolean;
  /** Уже показывался. */
  shown: boolean;
}

const HIDDEN: Visibility = { onScreen: false, shown: false };

export interface OnScreen {
  ref: AnimatedRef<View>;
  visibility: Visibility;
  /** Вызвать из `onLayout`: первый показ — без ожидания проверки на кадре. */
  checkOnLayout: () => void;
}

/** Виден ли элемент в окне. */
export const useOnScreen = (): OnScreen => {
  const ref = useAnimatedRef<View>();
  const { width, height } = useWindowDimensions();
  const [visibility, setVisibility] = useState(HIDDEN);
  const current = useSharedValue(false);
  const checkedAt = useSharedValue(0);

  const update = useCallback((onScreen: boolean) => {
    setVisibility(previous =>
      previous.onScreen === onScreen
        ? previous
        : { onScreen, shown: previous.shown || onScreen },
    );
  }, []);

  const { setActive } = useFrameCallback(({ timestamp }) => {
    if (timestamp - checkedAt.value < CHECK_INTERVAL) return;

    checkedAt.value = timestamp;

    const frame = measure(ref);

    if (!frame) return;

    const next = isOnScreen(frame, width, height);

    if (next !== current.value) {
      current.value = next;
      scheduleOnRN(update, next);
    }
  }, false);

  // Раньше обычной очистки: снятую вёрстку измерять уже нельзя.
  useLayoutEffect(() => () => setActive(false), [setActive]);

  const checkOnLayout = useCallback(() => {
    // До первой раскладки измерять нечего.
    setActive(true);
    ref.current?.measureInWindow((pageX, pageY, itemWidth, itemHeight) => {
      const frame = { pageX, pageY, width: itemWidth, height: itemHeight };

      if (isOnScreen(frame, width, height)) update(true);
    });
  }, [ref, width, height, setActive, update]);

  return { ref, visibility, checkOnLayout };
};
