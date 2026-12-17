import { useTheme } from "@shared/lib/theme";
import React, { memo } from "react";
import { StyleSheet } from "react-native";

import { ITouchableProps, Touchable } from "../touchable";
import { FIELD_BORDER_WIDTH, FIELD_METRICS, TFieldSize } from "./field-metrics";

export interface IFieldFrameProps<T = unknown> extends ITouchableProps<T> {
  size?: TFieldSize;
  /** Рамка цвета акцента. */
  focused?: boolean;
  /** Рамка danger — главнее фокуса. */
  error?: boolean;
  /**
   * Отклик на нажатие (прозрачность и масштаб) — у полей-триггеров. Редактируемое
   * поле при тапе только получает фокус. По умолчанию `true`.
   */
  pressFeedback?: boolean;
}

/**
 * Тело поля кита — общее для TextField, Select и других полей: заливка
 * `onSurface`, размеры из `field-metrics`, рамка состояний (прозрачная, акцент в
 * фокусе, danger при ошибке) без изменения высоты, недоступность — прозрачность
 * тела (подписи под полем остаются читаемыми).
 */
const FieldFrameImpl = <T,>({
  size = "medium",
  focused,
  error,
  disabled,
  pressFeedback = true,
  style,
  ...rest
}: IFieldFrameProps<T>) => {
  const { colors } = useTheme();
  const borderColor = error
    ? colors.danger
    : focused
      ? colors.primary
      : "transparent";

  return (
    <Touchable<T>
      disabled={disabled}
      animatedOpacity={pressFeedback ? undefined : 1}
      animatedScale={pressFeedback ? undefined : 1}
      style={[
        styles.frame,
        styles[size],
        { backgroundColor: colors.onSurface, borderColor },
        disabled && styles.disabled,
        style,
      ]}
      {...rest}
    />
  );
};

export const FieldFrame = memo(FieldFrameImpl) as typeof FieldFrameImpl;

const frameSize = (size: TFieldSize) => {
  const { minHeight, paddingVertical, paddingHorizontal, radius } =
    FIELD_METRICS[size];

  return {
    minHeight,
    paddingVertical: paddingVertical - FIELD_BORDER_WIDTH,
    paddingHorizontal: paddingHorizontal - FIELD_BORDER_WIDTH,
    borderRadius: radius,
  };
};

const styles = StyleSheet.create({
  frame: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: FIELD_BORDER_WIDTH,
  },
  medium: frameSize("medium"),
  small: frameSize("small"),
  disabled: {
    opacity: 0.5,
  },
});
