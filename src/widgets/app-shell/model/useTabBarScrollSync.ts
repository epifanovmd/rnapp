import { useFocusEffect } from "@react-navigation/native";
import { resolveScrollEdge } from "@shared/lib/bars";
import type { IScrollValues } from "@shared/lib/scroll";
import { useCallback } from "react";
import { useAnimatedReaction, useSharedValue } from "react-native-reanimated";

import { useTabBar } from "./tab-bar-context";
import { resolveScrollToggle } from "./tab-bar-toggle";

/**
 * Поведение таб-панели: прячется и показывается целиком после накопления
 * порога — на отпускании доводить нечего, состояние всегда крайнее.
 */
export const useTabBarScrollSync = (scroll: IScrollValues) => {
  const { offset: barOffset, show, hide } = useTabBar();
  // по одному значению: захват объекта целиком клонировал бы его на UI-поток
  const { offsetY, overscrollTop, overscrollBottom, maxOffsetY } = scroll;
  const accumulated = useSharedValue(0);

  useAnimatedReaction(
    () => barOffset.value === 0,
    (isShown, wasShown) => {
      if (isShown && wasShown === false) accumulated.value = 0;
    },
  );

  // Накопленное не переходит через уход с вкладки. Слушателем, а не
  // `useIsFocused`: тот перерисовывал бы весь экран на каждом переходе.
  useFocusEffect(
    useCallback(() => {
      accumulated.value = 0;

      return () => {
        accumulated.value = 0;
      };
    }, [accumulated]),
  );

  useAnimatedReaction(
    () => offsetY.value,
    (offset, prevOffset) => {
      if (prevOffset === null || offset === prevOffset) return;

      const edge = resolveScrollEdge(
        offset,
        overscrollTop.value,
        overscrollBottom.value,
        maxOffsetY.value,
      );
      const { accumulated: next, command } = resolveScrollToggle(
        accumulated.value,
        offset - prevOffset,
        edge,
      );

      accumulated.value = next;
      if (command === "hide") hide();
      if (command === "show") show();
    },
    [show, hide],
  );
};
