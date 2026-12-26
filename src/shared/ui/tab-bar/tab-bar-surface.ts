import type { TTabBarSurface } from "./tab-bar.types";

/**
 * Фон панели по умолчанию. `BlurView` на Android на каждом кадре
 * перерисовывает процессором всё окно — и при переходах стека поверх вкладок:
 * на время анимации стек прикрепляет и закрытые экраны.
 */
export const defaultTabBarSurface = (os: string): TTabBarSurface =>
  os === "android" ? "solid" : "blur";
