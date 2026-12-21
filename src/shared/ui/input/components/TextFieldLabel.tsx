import { useTheme } from "@shared/lib/theme";
import React, { FC, memo, useCallback } from "react";
import { LayoutChangeEvent, StyleSheet } from "react-native";
import Animated, {
  useAnimatedStyle,
  withTiming,
} from "react-native-reanimated";

import { getTextStyle } from "../../text";

export interface ITextFieldLabelProps {
  label: string;
  /** Поле в фокусе или заполнено — label уплывает вверх. */
  active: boolean;
  /** В фокусе — подпись цвета акцента. */
  focused: boolean;
  error: boolean;
  duration: number;
  /** Отступ от верха поля (`resolveTextFieldLabelLayout`). */
  top: number;
  /**
   * Измеренная высота label по всем строкам и типографика, в которой она снята
   * (`active`): высота покоя и активной подписи различаются.
   */
  onLayout?: (height: number, active: boolean) => void;
}

const CAPTION = getTextStyle("Caption_M3");
const BODY = getTextStyle("Body_M2");

/**
 * Плавающий label: уменьшается и подкрашивается при активности/ошибке; длинный переносится в ширину поля.
 */
export const TextFieldLabel: FC<ITextFieldLabelProps> = memo(
  ({ label, active, focused, error, duration, top, onLayout }) => {
    const { colors } = useTheme();

    const animatedStyle = useAnimatedStyle(() => {
      const color = error
        ? colors.danger
        : focused
          ? colors.primary
          : colors.textSecondary;
      const textStyle = active ? CAPTION : BODY;

      return {
        ...textStyle,
        fontSize: withTiming(textStyle.fontSize, { duration }),
        top: withTiming(top, { duration }),
        color: withTiming(color, { duration }),
      };
    }, [active, focused, error, colors, duration, top]);

    const handleLayout = useCallback(
      (event: LayoutChangeEvent) => {
        onLayout?.(event.nativeEvent.layout.height, active);
      },
      [onLayout, active],
    );

    return (
      <Animated.Text
        style={[styles.label, animatedStyle]}
        onLayout={handleLayout}
      >
        {label}
      </Animated.Text>
    );
  },
);

const styles = StyleSheet.create({
  label: {
    position: "absolute",
    left: 0,
    right: 0,
  },
});
