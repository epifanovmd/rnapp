import { useTheme } from "@shared/lib/theme";
import React, { FC, memo } from "react";
import { StyleProp, StyleSheet, View, ViewStyle } from "react-native";

import { FIELD_BORDER_WIDTH, FIELD_METRICS } from "../field";
import { Text } from "../text";
import { OtpCursor } from "./OtpCursor";

export interface IOtpCellProps {
  /** Цифра или пустая строка. */
  digit: string;
  /** Сюда попадёт следующая цифра, поле в фокусе. */
  active: boolean;
  error: boolean;
  /** Точка вместо цифры. */
  secure: boolean;
  /** Поверх вида по умолчанию; рамка фокуса и ошибки остаётся главнее. */
  style?: StyleProp<ViewStyle>;
}

/** Ячейка кода: рамка состояний как у полей кита, цифра, точка или курсор. */
export const OtpCell: FC<IOtpCellProps> = memo(
  ({ digit, active, error, secure, style }) => {
    const { colors } = useTheme();
    const borderColor = error
      ? colors.danger
      : active
        ? colors.primary
        : undefined;

    return (
      <View
        style={[
          styles.cell,
          { backgroundColor: colors.onSurface },
          style,
          !!borderColor && { borderColor },
        ]}
      >
        {!!digit && secure && (
          <View style={[styles.dot, { backgroundColor: colors.textPrimary }]} />
        )}
        {!!digit && !secure && (
          <Text textStyle={"Title_XL"} maxFontSizeMultiplier={1.2}>
            {digit}
          </Text>
        )}
        {!digit && active && <OtpCursor />}
      </View>
    );
  },
);

const styles = StyleSheet.create({
  cell: {
    flex: 1,
    maxWidth: 56,
    height: FIELD_METRICS.medium.minHeight,
    borderRadius: FIELD_METRICS.small.radius,
    borderWidth: FIELD_BORDER_WIDTH,
    borderColor: "transparent",
    alignItems: "center",
    justifyContent: "center",
  },
  dot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
});
