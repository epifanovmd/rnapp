import type { BottomTabNavigationOptions } from "@react-navigation/bottom-tabs";
import type { ITabBarItem } from "@shared/ui";

type TTabOptions = Pick<
  BottomTabNavigationOptions,
  | "title"
  | "tabBarLabel"
  | "tabBarIcon"
  | "tabBarBadge"
  | "tabBarAccessibilityLabel"
>;

const renderNoIcon = () => null;

/**
 * Вкладка панели из опций экрана; подпись — `tabBarLabel`-строка или `title`.
 * Иконка — функция из опций как есть: одинаковые опции дают равные вкладки.
 */
export const toTabBarItem = (
  key: string,
  options: TTabOptions = {},
): ITabBarItem => {
  const title =
    typeof options.tabBarLabel === "string"
      ? options.tabBarLabel
      : options.title;

  return {
    key,
    title,
    renderIcon: options.tabBarIcon ?? renderNoIcon,
    badge: options.tabBarBadge,
    accessibilityLabel: options.tabBarAccessibilityLabel ?? title,
  };
};
