import { useTheme } from "@shared/lib/theme";
import React, { ReactNode } from "react";
import { StyleSheet, TouchableOpacity } from "react-native";

import { FieldFrame } from "../../field";
import { Col } from "../../flex-view";
import { Icon } from "../../icon";
import { Spinner } from "../../spinner";
import { Text } from "../../text";

export interface ISelectTriggerProps {
  label?: string;
  description?: string;
  errorMessage?: string;
  disabled?: boolean;
  loading?: boolean;
  /** Крестик очистки вместо шеврона. */
  showClear?: boolean;
  /** Шеврон справа (у Autocomplete его нет). */
  showChevron?: boolean;
  onPress: () => void;
  onClear?: () => void;
  /**
   * Значение не выбрано: с подписью поле выглядит как пустой TextField — подпись
   * на месте значения, плейсхолдер не показывается.
   */
  empty?: boolean;
  /** Значение: текст, теги или свой узел. */
  children: ReactNode;
}

const hitSlop = { top: 12, right: 12, bottom: 12, left: 12 };

/**
 * Поле-триггер в стиле TextField: подпись и значение внутри, справа —
 * спиннер, крестик очистки или шеврон; под полем — ошибка или подсказка.
 */
export const SelectTrigger = ({
  label,
  description,
  errorMessage,
  disabled,
  loading,
  showClear,
  showChevron = true,
  onPress,
  onClear,
  empty,
  children,
}: ISelectTriggerProps) => {
  const { colors } = useTheme();

  const renderAccessory = () => {
    if (loading) return <Spinner size={18} />;
    if (showClear) {
      return (
        <TouchableOpacity
          hitSlop={hitSlop}
          onPress={onClear}
          accessibilityRole={"button"}
          accessibilityLabel={"Очистить"}
        >
          <Icon
            name={"closeCircleFilled"}
            size={20}
            color={colors.textTertiary}
          />
        </TouchableOpacity>
      );
    }
    if (showChevron) {
      return (
        <Icon name={"chevronDown"} size={20} color={colors.textTertiary} />
      );
    }

    return null;
  };

  const footer = errorMessage || description;

  return (
    <Col gap={4}>
      <FieldFrame
        disabled={disabled}
        error={!!errorMessage}
        onPress={onPress}
        style={styles.field}
        accessibilityRole={"button"}
        accessibilityLabel={label}
        accessibilityState={{ disabled: !!disabled }}
      >
        {/* Раскладка подписи — как у TextField: в покое на месте значения,
            со значением — над ним. */}
        <Col flex={1}>
          {!!label && (
            <Text
              textStyle={empty ? "Body_M2" : "Caption_M3"}
              color={"textSecondary"}
              numberOfLines={empty ? 1 : undefined}
            >
              {label}
            </Text>
          )}
          {(!empty || !label) && children}
        </Col>
        {renderAccessory()}
      </FieldFrame>
      {!!footer && (
        <Text
          textStyle={"Caption_M3"}
          color={errorMessage ? "danger" : "textSecondary"}
          mh={16}
        >
          {footer}
        </Text>
      )}
    </Col>
  );
};

const styles = StyleSheet.create({
  field: {
    gap: 8,
  },
});
