import { barProgress } from "@shared/lib/bars";

/**
 * Как таб-панель уходит с глаз:
 * slide — уезжает вниз за край экрана;
 * shrink — остаётся на месте и сжимается вместе с иконками и подписями;
 * none — не прячется.
 */
export type TTabBarHideMode = "slide" | "shrink" | "none";

/** Масштаб панели в сжатом состоянии. */
const MIN_SCALE = 0.7;
/** Сдвиг сжатой панели вниз, px. */
const SHRINK_SHIFT = 24;

/** Стиль скрытия по смещению панели `offset` и её высоте (worklet). */
export const tabBarHideStyle = (
  mode: TTabBarHideMode,
  offset: number,
  height: number,
) => {
  "worklet";

  if (mode === "none") return {};
  if (mode === "slide") return { transform: [{ translateY: offset }] };

  const progress = barProgress(offset, height);

  return {
    transform: [
      { scale: 1 - (1 - MIN_SCALE) * progress },
      { translateY: SHRINK_SHIFT * progress },
    ],
  };
};
