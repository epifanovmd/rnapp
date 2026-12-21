import { useTheme } from "@shared/lib/theme";
import {
  memo,
  PropsWithChildren,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  Insets,
  Pressable,
  PressableProps,
  StyleSheet,
  View,
} from "react-native";
import Animated, {
  Extrapolation,
  interpolate,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

import { Spinner } from "../spinner";

export interface ISwitchProps extends Omit<PressableProps, "onPress"> {
  isActive?: boolean;
  /**
   * Синхронный или асинхронный обработчик. Если вернул Promise — до его
   * завершения в бегунке крутится спиннер, нажатия блокируются; позиция
   * остаётся за `isActive` (родитель обновляет его по факту успеха).
   */
  onChange?: (active: boolean) => void | Promise<unknown>;
  /** Внешний индикатор занятости (в дополнение к автодетекту Promise). */
  loading?: boolean;
  duration?: number;
}

const hitSlop: Insets = {
  top: 8,
  right: 8,
  bottom: 8,
  left: 8,
};

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

const TRACK_WIDTH = 48;
const TRACK_PADDING = 2;
const THUMB_SIZE = 20;
const THUMB_TRAVEL = TRACK_WIDTH - TRACK_PADDING * 2 - THUMB_SIZE;

export const Switch = memo<PropsWithChildren<ISwitchProps>>(
  ({
    isActive,
    duration = 250,
    style,
    disabled,
    loading,
    onChange,
    ...rest
  }) => {
    const position = useSharedValue(isActive ? 1 : 0);
    const { colors } = useTheme();
    const [pending, setPending] = useState(false);
    const mountedRef = useRef(true);

    const busy = pending || !!loading;

    useEffect(() => {
      mountedRef.current = true;

      return () => {
        mountedRef.current = false;
      };
    }, []);

    useEffect(() => {
      position.value = withTiming(isActive ? 1 : 0, { duration });
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isActive]);

    // Бегунок — белый круг, едет на ширину трека минус свой размер.
    const thumbStyle = useAnimatedStyle(() => {
      const translateX = interpolate(position.value, [0, 1], [0, THUMB_TRAVEL]);

      const scale = interpolate(
        position.value,
        [0, 0.5, 1],
        [1, 0.9, 1],
        Extrapolation.CLAMP,
      );

      return {
        transform: [{ translateX }, { scale }],
      };
    });

    // Трек: выкл. — нейтральный, вкл. — акцент; недоступность — прозрачность.
    const trackStyle = useAnimatedStyle(
      () => ({
        backgroundColor: interpolateColor(
          position.value,
          [0, 1],
          [colors.border, colors.primary],
        ),
        opacity: withTiming(disabled ? 0.4 : 1, { duration }),
      }),
      [disabled, colors, duration],
    );

    const handlePress = useCallback(() => {
      if (busy) {
        return;
      }

      const result = onChange?.(!isActive);

      // Промис → занятость до завершения (успех и ошибка равнозначно:
      // позицией владеет isActive родителя).
      if (result && typeof result.then === "function") {
        setPending(true);

        const finish = () => {
          if (mountedRef.current) {
            setPending(false);
          }
        };

        result.then(finish, finish);
      }
    }, [onChange, isActive, busy]);

    return (
      <AnimatedPressable
        accessibilityRole={"switch"}
        accessibilityState={{
          checked: !!isActive,
          disabled: !!disabled,
          busy,
        }}
        style={[SS.container, trackStyle, style]}
        onPress={handlePress}
        disabled={disabled || busy}
        hitSlop={hitSlop}
        {...rest}
      >
        <View style={[SS.content]}>
          <Animated.View
            style={[
              SS.thumb,
              { backgroundColor: colors.white, shadowColor: colors.black },
              thumbStyle,
            ]}
          >
            {busy && <Spinner size={14} color={colors.primary} />}
          </Animated.View>
        </View>
      </AnimatedPressable>
    );
  },
);

const SS = StyleSheet.create({
  container: {
    borderRadius: 12,
    padding: TRACK_PADDING,
    height: 24,
    width: TRACK_WIDTH,
  },
  content: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  thumb: {
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: THUMB_SIZE / 2,
    alignItems: "center",
    justifyContent: "center",
    shadowOpacity: 0.2,
    shadowRadius: 2,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },
});
