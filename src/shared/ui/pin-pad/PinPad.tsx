import { useCodeValue } from "@shared/lib/hooks";
import React, { FC, memo, ReactNode, useCallback, useEffect } from "react";
import { StyleProp, StyleSheet, View, ViewStyle } from "react-native";
import { HapticFeedbackTypes, trigger } from "react-native-haptic-feedback";

import { Icon } from "../icon";
import { Text } from "../text";
import { Touchable } from "../touchable";
import { appendPinDigit, removePinDigit } from "./pin-value";
import { PinPadDots } from "./PinPadDots";
import { IPinPadKeyProps, PinPadKey } from "./PinPadKey";

/** Состояние клавиши для своей отрисовки. */
export type TPinPadKeyRenderInfo = Omit<IPinPadKeyProps, "style">;

export interface IPinPadProps {
  /** Количество цифр; по умолчанию 4. */
  length?: number;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  /** Код набран полностью; повторно — только после изменения кода. */
  onComplete?: (value: string) => void;
  /**
   * Встряхивает точки и красит их; строка — ещё и текст под ними. Код и ошибку
   * сбрасывает вызывающий.
   */
  error?: string | boolean;
  disabled?: boolean;
  title?: string;
  /** Текст под точками; при ошибке вместо него её текст. */
  description?: string;
  /** Вибрация на нажатие и ошибку; по умолчанию включена. */
  haptic?: boolean;
  /** Действие слева от нуля: биометрия, «Забыли код?». */
  leftAction?: ReactNode;
  /** Действие на месте удаления, пока код пуст. */
  rightAction?: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Сторона клавиши; по умолчанию 76. */
  keySize?: number;
  /** Расстояние между рядами клавиш; по умолчанию 14. */
  rowGap?: number;
  /** Расстояние между клавишами ряда; по умолчанию 24. */
  columnGap?: number;
  /** Вид клавиш с цифрами; стабильная ссылка — иначе клавиши рендерятся на каждое нажатие. */
  keyStyle?: StyleProp<ViewStyle>;
  /** Вид точек индикатора; `borderColor` перекрывает цвета состояний. */
  dotStyle?: StyleProp<ViewStyle>;
  /** Своя клавиша вместо стандартной: обязана вызвать `onPress(digit)`. */
  renderKey?: (info: TPinPadKeyRenderInfo) => ReactNode;
}

const DEFAULT_LENGTH = 4;
const DEFAULT_KEY_SIZE = 76;
const DEFAULT_ROW_GAP = 14;
const DEFAULT_COLUMN_GAP = 24;
const DIGIT_ROWS = [
  ["1", "2", "3"],
  ["4", "5", "6"],
  ["7", "8", "9"],
];

/** Набор код-пароля на экранной клавиатуре: точки-индикатор и клавиши 3×4. */
export const PinPad: FC<IPinPadProps> = memo(
  ({
    length = DEFAULT_LENGTH,
    value: valueProp,
    defaultValue,
    onChange,
    onComplete,
    error,
    disabled = false,
    title,
    description,
    haptic = true,
    leftAction,
    rightAction,
    style,
    keySize = DEFAULT_KEY_SIZE,
    rowGap = DEFAULT_ROW_GAP,
    columnGap = DEFAULT_COLUMN_GAP,
    keyStyle,
    dotStyle,
    renderKey,
  }) => {
    const [value, updateValue] = useCodeValue({
      length,
      value: valueProp,
      defaultValue,
      onChange,
      onComplete,
    });
    const hasError = !!error;
    const message = typeof error === "string" && error ? error : description;
    const canDelete = !disabled && value.length > 0;
    const showRightAction = !!rightAction && value.length === 0;
    const rowStyle = [styles.row, { gap: columnGap }];
    const cellStyle = { width: keySize, height: keySize };

    useEffect(() => {
      if (hasError && haptic) trigger(HapticFeedbackTypes.notificationError);
    }, [hasError, haptic]);

    const change = useCallback(
      (updater: (previous: string) => string) => {
        if (haptic) trigger(HapticFeedbackTypes.selection);
        updateValue(updater);
      },
      [haptic, updateValue],
    );

    const handleDigit = useCallback(
      (digit: string) =>
        change(previous => appendPinDigit(previous, digit, length)),
      [change, length],
    );
    const handleDelete = useCallback(() => change(removePinDigit), [change]);
    const handleClear = useCallback(() => change(() => ""), [change]);

    const renderDigit = (digit: string): ReactNode => {
      const info = { digit, disabled, onPress: handleDigit };

      return renderKey ? (
        renderKey(info)
      ) : (
        <PinPadKey {...info} style={keyStyle} />
      );
    };

    return (
      <View style={[styles.root, style]}>
        <View style={styles.header}>
          {!!title && (
            <Text textStyle={"Title_L"} textAlign={"center"}>
              {title}
            </Text>
          )}
          <PinPadDots
            length={length}
            filledCount={value.length}
            error={hasError}
            dotStyle={dotStyle}
          />
          <Text
            color={hasError ? "danger" : "textSecondary"}
            textAlign={"center"}
            accessibilityLiveRegion={"polite"}
            style={styles.message}
          >
            {message}
          </Text>
        </View>

        <View style={[{ gap: rowGap }, disabled && styles.disabled]}>
          {DIGIT_ROWS.map(row => (
            <View key={row[0]} style={rowStyle}>
              {row.map(digit => (
                <View key={digit} style={cellStyle}>
                  {renderDigit(digit)}
                </View>
              ))}
            </View>
          ))}
          <View style={rowStyle}>
            <View style={[cellStyle, styles.action]}>{leftAction}</View>
            <View style={cellStyle}>{renderDigit("0")}</View>
            {showRightAction ? (
              <View style={[cellStyle, styles.action]}>{rightAction}</View>
            ) : (
              <View style={cellStyle}>
                <Touchable
                  disabled={!canDelete}
                  onPress={handleDelete}
                  onLongPress={handleClear}
                  accessibilityRole={"button"}
                  accessibilityLabel={"Удалить цифру"}
                  accessibilityHint={"Долгое нажатие стирает весь код"}
                  style={[styles.delete, !canDelete && styles.deleteIdle]}
                >
                  <Icon name={"backspace"} size={28} />
                </Touchable>
              </View>
            )}
          </View>
        </View>
      </View>
    );
  },
);

const styles = StyleSheet.create({
  root: {
    alignItems: "center",
    gap: 24,
  },
  header: {
    alignItems: "center",
    gap: 16,
  },
  // Место под строку есть всегда: появление ошибки не сдвигает клавиши.
  message: {
    minHeight: 18,
  },
  disabled: {
    opacity: 0.5,
  },
  row: {
    flexDirection: "row",
  },
  action: {
    alignItems: "center",
    justifyContent: "center",
  },
  delete: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  deleteIdle: {
    opacity: 0.3,
  },
});
