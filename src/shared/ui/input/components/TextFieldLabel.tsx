import { useTheme } from "@shared/lib/theme";
import React, { FC, memo, useCallback, useEffect } from "react";
import { LayoutChangeEvent, StyleSheet } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

import { getTextStyle } from "../../text";
import { textFieldLabelTransform } from "../text-field-label-layout";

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
const FONTS = { rest: BODY.fontSize, active: CAPTION.fontSize };

/**
 * Плавающий label: уменьшается и подкрашивается при активности/ошибке; длинный переносится в ширину поля.
 */
export const TextFieldLabel: FC<ITextFieldLabelProps> = memo(
  ({ label, active, focused, error, duration, top, onLayout }) => {
    const { colors } = useTheme();

    const progress = useSharedValue(active ? 1 : 0);

    useEffect(() => {
      progress.value = withTiming(active ? 1 : 0, { duration });
    }, [active, duration, progress]);

    // Типографика и место — сразу конечные, движение — трансформом: текст не
    // перемеряется на каждом кадре. Всё в одном стиле — меняется в одном кадре.
    const animatedStyle = useAnimatedStyle(() => {
      const color = error
        ? colors.danger
        : focused
          ? colors.primary
          : colors.textSecondary;
      const { translateY, scale } = textFieldLabelTransform(
        progress.value,
        active,
        FONTS,
      );

      return {
        ...(active ? CAPTION : BODY),
        top,
        color: withTiming(color, { duration }),
        transform: [{ translateY }, { scale }],
      };
    }, [active, focused, error, colors, duration, top, progress]);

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
    transformOrigin: "left top",
  },
});
