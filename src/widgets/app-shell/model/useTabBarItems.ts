import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { useStableValue } from "@shared/lib/hooks";
import type { ITabBarItem } from "@shared/ui";

import { toTabBarItem } from "./tab-bar-item";

/**
 * Вкладки панели из опций экранов. Навигатор пересоздаёт опции на каждом
 * переключении — список стабилен по содержимому, чтобы вкладки не перерисовывались.
 */
export const useTabBarItems = ({
  state,
  descriptors,
}: Pick<BottomTabBarProps, "state" | "descriptors">): ITabBarItem[] =>
  useStableValue(
    state.routes.map(({ key }) => toTabBarItem(key, descriptors[key]?.options)),
  );
