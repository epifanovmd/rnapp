import { useScreenReady } from "@shared/lib/navigation";
import { FC, PropsWithChildren, ReactNode } from "react";

export interface IAfterTransitionProps {
  /** Что показать до конца анимации. По умолчанию — ничего. */
  fallback?: ReactNode;
}

/**
 * Монтирует содержимое после анимации открытия экрана: монтаж не задерживает
 * старт перехода, а холсты Skia не рисуются, пока экран за краем.
 */
export const AfterTransition: FC<PropsWithChildren<IAfterTransitionProps>> = ({
  fallback = null,
  children,
}) => (useScreenReady() ? children : fallback);
