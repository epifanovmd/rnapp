import type { StackNavigationOptions } from "@react-navigation/stack";

import type { TStackTransition } from "./stack-transition.types";
import { depth, fadeShift, rise, slide, zoom } from "./transitions";

/**
 * Анимации экранов JS-стека — опции для `screenOptions` или отдельного экрана.
 * Анимацию пары экранов задаёт верхний.
 */
export const STACK_TRANSITIONS: Record<
  TStackTransition,
  StackNavigationOptions
> = { slide, depth, rise, zoom, fadeShift };

export const isStackTransition = (value: unknown): value is TStackTransition =>
  typeof value === "string" && Object.hasOwn(STACK_TRANSITIONS, value);
