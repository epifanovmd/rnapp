import { useCallback } from "react";
import type { LayoutChangeEvent } from "react-native";

import { useTabBar } from "./tab-bar-context";

/**
 * Замер панели для отступа контента. `bottomGap` — расстояние от панели до
 * низа экрана: у плавающей это safe area, он прибавляется к её высоте.
 */
export const useTabBarLayout = (bottomGap: number) => {
  const { setHeight } = useTabBar();

  return useCallback(
    ({ nativeEvent }: LayoutChangeEvent) =>
      setHeight(nativeEvent.layout.height + bottomGap),
    [setHeight, bottomGap],
  );
};
