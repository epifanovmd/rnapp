import {
  mergeRefs,
  useBoolean,
  useCodeValue,
  useMergedCallback,
} from "@shared/lib/hooks";
import { useKeyboardAwareField } from "@shared/lib/keyboard-aware";
import { useTheme } from "@shared/lib/theme";
import React, {
  forwardRef,
  Fragment,
  ReactNode,
  useCallback,
  useMemo,
  useRef,
} from "react";
import {
  StyleProp,
  StyleSheet,
  TextInput,
  TextInputProps,
  View,
  ViewStyle,
} from "react-native";
import Animated from "react-native-reanimated";

import { Field } from "../field";
import { activeOtpCell, isOtpGroupStart, parseOtpValue } from "./otp-value";
import { IOtpCellProps, OtpCell } from "./OtpCell";

/** Состояние ячейки для своей отрисовки. */
export interface IOtpCellRenderInfo extends Omit<IOtpCellProps, "style"> {
  index: number;
}

export interface IOtpInputProps extends Pick<
  TextInputProps,
  "autoFocus" | "onBlur" | "onFocus" | "testID"
> {
  /** Количество цифр; по умолчанию 6. */
  length?: number;
  value?: string;
  defaultValue?: string;
  /** Только цифры, не длиннее `length`. */
  onChangeText?: (value: string) => void;
  /** Код набран полностью; повторно — только после изменения кода. */
  onComplete?: (value: string) => void;
  /** Текст под ячейками; `true` — только рамки цвета ошибки. */
  error?: string | boolean;
  disabled?: boolean;
  /** Точки вместо цифр; подстановка кода из SMS выключается. */
  secure?: boolean;
  label?: string;
  description?: string;
  style?: StyleProp<ViewStyle>;
  /** Размер, скругление, фон ячейки; стабильная ссылка — иначе ячейки рендерятся на каждый ввод. */
  cellStyle?: StyleProp<ViewStyle>;
  /** Расстояние между ячейками; по умолчанию 8. */
  gap?: number;
  /** Разделитель после каждых `groupSize` ячеек: «123–456». */
  groupSize?: number;
  /** Своя ячейка вместо стандартной; касания и ввод остаются у компонента. */
  renderCell?: (info: IOtpCellRenderInfo) => ReactNode;
}

const DEFAULT_LENGTH = 6;
const DEFAULT_GAP = 8;
/** Не `transparent`: нулевой цвет Android считает незаданным и рисует текст цветом темы. */
const HIDDEN_TEXT_COLOR = "rgba(0, 0, 0, 0.004)";

/**
 * Ввод числового кода по ячейкам. Ввод принимает один прозрачный TextInput поверх
 * ячеек: вставка, удаление и подстановка кода из SMS — системные. `ref` — на него.
 */
export const OtpInput = forwardRef<TextInput, IOtpInputProps>(
  (
    {
      length = DEFAULT_LENGTH,
      value: valueProp,
      defaultValue,
      onChangeText,
      onComplete,
      error,
      disabled = false,
      secure = false,
      label,
      description,
      style,
      cellStyle,
      gap = DEFAULT_GAP,
      groupSize,
      renderCell,
      onFocus,
      onBlur,
      ...inputProps
    },
    ref,
  ) => {
    const { colors } = useTheme();
    const inputRef = useRef<TextInput>(null);
    const setInputRef = useMemo(() => mergeRefs([inputRef, ref]), [ref]);
    const keyboardAware = useKeyboardAwareField(inputRef);
    const [isFocused, setFocused, setBlurred] = useBoolean();
    const [value, updateValue] = useCodeValue({
      length,
      value: valueProp,
      defaultValue,
      onChange: onChangeText,
      onComplete,
    });

    const handleFocus = useMergedCallback(onFocus, setFocused);
    const handleBlur = useMergedCallback(onBlur, setBlurred);
    const handleChangeText = useCallback(
      (text: string) => updateValue(() => parseOtpValue(text, length)),
      [length, updateValue],
    );

    const activeCell = isFocused ? activeOtpCell(value.length, length) : -1;

    return (
      <Animated.View
        ref={keyboardAware.containerRef}
        collapsable={false}
        onLayout={keyboardAware.onLayout}
        style={style}
      >
        <Field
          label={label}
          description={description}
          error={typeof error === "string" ? error : undefined}
          accessible={false}
          disabled
        >
          <View style={disabled && styles.disabled}>
            <View
              style={[styles.cells, { gap }]}
              accessibilityElementsHidden
              importantForAccessibility={"no-hide-descendants"}
            >
              {Array.from({ length }, (_, index) => {
                const state = {
                  digit: value[index] ?? "",
                  active: index === activeCell,
                  error: !!error,
                  secure,
                };

                return (
                  <Fragment key={index}>
                    {isOtpGroupStart(index, groupSize) && (
                      <View
                        style={[
                          styles.separator,
                          { backgroundColor: colors.textTertiary },
                        ]}
                      />
                    )}
                    {renderCell ? (
                      renderCell({ ...state, index })
                    ) : (
                      <OtpCell {...state} style={cellStyle} />
                    )}
                  </Fragment>
                );
              })}
            </View>
            <TextInput
              {...inputProps}
              ref={setInputRef}
              value={value}
              onChangeText={handleChangeText}
              onFocus={handleFocus}
              onBlur={handleBlur}
              editable={!disabled}
              secureTextEntry={secure}
              keyboardType={"number-pad"}
              autoComplete={secure ? "off" : "sms-otp"}
              textContentType={secure ? "none" : "oneTimeCode"}
              accessibilityLabel={label ?? "Код"}
              caretHidden
              style={styles.input}
            />
          </View>
        </Field>
      </Animated.View>
    );
  },
);

const styles = StyleSheet.create({
  cells: {
    flexDirection: "row",
    alignItems: "center",
  },
  separator: {
    width: 10,
    height: 2,
    borderRadius: 1,
  },
  disabled: {
    opacity: 0.5,
  },
  // Кегль 1: текст сжат у левого края, поэтому тап по любой ячейке ставит каретку в
  // конец. opacity: 0 нельзя — iOS не отдаёт касания прозрачному view.
  input: {
    ...StyleSheet.absoluteFill,
    padding: 0,
    fontSize: 1,
    color: HIDDEN_TEXT_COLOR,
  },
});
