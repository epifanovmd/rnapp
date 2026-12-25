import React, { FC, PropsWithChildren } from "react";
import { StyleProp, ViewProps, ViewStyle } from "react-native";
import Animated from "react-native-reanimated";

import { FrozenContent } from "./FrozenContent";
import { useOnScreen } from "./useOnScreen";

interface OffscreenFreezeProps extends Pick<ViewProps, "onLayout"> {
  style?: StyleProp<ViewStyle>;
}

/**
 * Контейнер холста: за краем экрана содержимое не обновляется, при
 * возвращении — сразу последнее. iOS не возвращает буферы слою, который не
 * виден: перерисовка такого холста держит главный поток до секунды.
 */
export const OffscreenFreeze: FC<PropsWithChildren<OffscreenFreezeProps>> = ({
  style,
  onLayout,
  children,
}) => {
  const { ref, onScreen } = useOnScreen();

  return (
    <Animated.View
      ref={ref}
      style={style}
      onLayout={onLayout}
      collapsable={false}
    >
      <FrozenContent frozen={!onScreen}>{children}</FrozenContent>
    </Animated.View>
  );
};
