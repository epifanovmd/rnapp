import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { ITabBarAppearance, TabBar } from "@shared/ui";
import React, { FC, memo } from "react";

import type { TTabBarHideMode } from "./model/tab-bar-hide-style";
import { useShowTabBarOnChange } from "./model/useShowTabBarOnChange";
import { useTabBarEvents } from "./model/useTabBarEvents";
import { useTabBarItems } from "./model/useTabBarItems";
import { useTabBarLayout } from "./model/useTabBarLayout";
import { useTabBarStyle } from "./model/useTabBarStyle";

export interface IAppTabBarProps extends BottomTabBarProps, ITabBarAppearance {
  /** Как панель прячется при скролле. По умолчанию `"slide"`. */
  hideMode?: TTabBarHideMode;
}

/**
 * Таб-бар навигатора на `TabBar` кита: вкладки из опций экранов, события
 * навигатора, скрытие при скролле и высота для отступов контента. Вид —
 * пропсами `ITabBarAppearance`.
 */
export const AppTabBar: FC<IAppTabBarProps> = memo(
  ({
    state,
    descriptors,
    navigation,
    insets: { bottom },
    hideMode,
    variant = "floating",
    ...appearance
  }) => {
    const items = useTabBarItems({ state, descriptors });
    const { onPress, onLongPress } = useTabBarEvents({ state, navigation });
    const onLayout = useTabBarLayout(variant === "floating" ? bottom : 0);
    const hideStyle = useTabBarStyle(hideMode);

    useShowTabBarOnChange(state.index);

    return (
      <TabBar
        {...appearance}
        variant={variant}
        items={items}
        activeIndex={state.index}
        onPress={onPress}
        onLongPress={onLongPress}
        bottomInset={bottom}
        style={hideStyle}
        onLayout={onLayout}
      />
    );
  },
);
