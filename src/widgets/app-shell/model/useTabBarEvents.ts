import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { useCallback } from "react";

/**
 * Нажатия на вкладки как события навигатора: `tabPress` приходит и на активной
 * вкладке (`useScrollToTop`), и его можно отменить; `tabLongPress`.
 */
export const useTabBarEvents = ({
  state: { routes, index: activeIndex },
  navigation,
}: Pick<BottomTabBarProps, "state" | "navigation">) => {
  const onPress = useCallback(
    (key: string, index: number) => {
      const { defaultPrevented } = navigation.emit({
        type: "tabPress",
        target: key,
        canPreventDefault: true,
      });

      if (index === activeIndex || defaultPrevented) return;

      const { name, params } = routes[index];

      navigation.navigate(name, params);
    },
    [routes, activeIndex, navigation],
  );

  const onLongPress = useCallback(
    (key: string) => {
      navigation.emit({ type: "tabLongPress", target: key });
    },
    [navigation],
  );

  return { onPress, onLongPress };
};
