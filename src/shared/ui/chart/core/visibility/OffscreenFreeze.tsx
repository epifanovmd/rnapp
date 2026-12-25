import React, { FC, PropsWithChildren, useCallback } from "react";
import {
  LayoutChangeEvent,
  StyleProp,
  ViewProps,
  ViewStyle,
} from "react-native";
import Animated from "react-native-reanimated";

import { CanvasVisibilityContext } from "./canvas-visibility-context";
import { FrozenContent } from "./FrozenContent";
import { useOnScreen } from "./useOnScreen";

interface OffscreenFreezeProps extends Pick<ViewProps, "onLayout"> {
  style?: StyleProp<ViewStyle>;
}

/**
 * Контейнер холста: за краем экрана содержимое не обновляется, при
 * возвращении — сразу последнее. iOS не возвращает буферы слою, который не
 * виден: перерисовка такого холста держит главный поток до секунды, поэтому
 * холст внутри берёт размер из `useCanvasStyle`.
 */
export const OffscreenFreeze: FC<PropsWithChildren<OffscreenFreezeProps>> = ({
  style,
  onLayout,
  children,
}) => {
  const { ref, visibility, checkOnLayout } = useOnScreen();

  const handleLayout = useCallback(
    (event: LayoutChangeEvent) => {
      onLayout?.(event);
      checkOnLayout();
    },
    [onLayout, checkOnLayout],
  );

  return (
    <Animated.View
      ref={ref}
      style={style}
      onLayout={handleLayout}
      collapsable={false}
    >
      <CanvasVisibilityContext.Provider value={visibility.onScreen}>
        <FrozenContent frozen={visibility.shown && !visibility.onScreen}>
          {children}
        </FrozenContent>
      </CanvasVisibilityContext.Provider>
    </Animated.View>
  );
};
