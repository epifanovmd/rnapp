import {
  CardStyleInterpolators,
  StackNavigationOptions,
  TransitionSpecs,
} from "@react-navigation/stack";

/**
 * Переход корневого стека, одинаковый на платформах: экран въезжает справа,
 * предыдущий сдвигается следом на треть. Экран двигается без прозрачности —
 * она требует отдельного слоя на весь экран в каждом кадре.
 *
 * Тайминг задан вместе с движением: по умолчанию на Android он от системного
 * затухания (закрытие ~150 мс), и сдвиг на всю ширину выглядел бы рывком.
 */
export const STACK_TRANSITION: StackNavigationOptions = {
  cardStyleInterpolator: CardStyleInterpolators.forHorizontalIOS,
  transitionSpec: {
    open: TransitionSpecs.TransitionIOSSpec,
    close: TransitionSpecs.TransitionIOSSpec,
  },
};
