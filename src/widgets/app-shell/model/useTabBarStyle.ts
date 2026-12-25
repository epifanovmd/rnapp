import { useAnimatedStyle } from "react-native-reanimated";

import { useTabBar } from "./tab-bar-context";
import { tabBarHideStyle, TTabBarHideMode } from "./tab-bar-hide-style";

/**
 * Стиль скрытия таб-панели. Режимы читают одно состояние панели — меняется
 * только визуал, поведение при скролле общее.
 */
export const useTabBarStyle = (mode: TTabBarHideMode = "slide") => {
  const { offset, height } = useTabBar();

  return useAnimatedStyle(
    () => tabBarHideStyle(mode, offset.value, height.value),
    [mode, offset, height],
  );
};
