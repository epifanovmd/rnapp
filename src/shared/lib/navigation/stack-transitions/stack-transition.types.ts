import type {
  StackCardInterpolationProps,
  StackNavigationOptions,
} from "@react-navigation/stack";

export type TStackTransition =
  "slide" | "depth" | "rise" | "zoom" | "fadeShift";

/** Прогресс экрана: 0 — закрыт, 1 — открыт. */
export type TTransitionProgress =
  StackCardInterpolationProps["current"]["progress"];

/** Экран поверх текущего; у верхнего экрана его нет. */
export type TNextScreen = StackCardInterpolationProps["next"];

export type TTransitionSpec = NonNullable<
  StackNavigationOptions["transitionSpec"]
>;
