import { useTheme } from "@shared/lib/theme";
import React, { FC, memo } from "react";
import { StyleProp, StyleSheet, ViewStyle } from "react-native";

import { Text } from "../text";
import { Touchable } from "../touchable";

export interface IPinPadKeyProps {
  digit: string;
  disabled: boolean;
  onPress: (digit: string) => void;
  style?: StyleProp<ViewStyle>;
}

/** Клавиша с цифрой. */
export const PinPadKey: FC<IPinPadKeyProps> = memo(
  ({ digit, disabled, onPress, style }) => {
    const { colors } = useTheme();

    return (
      <Touchable<string>
        ctx={digit}
        disabled={disabled}
        onPress={onPress}
        animatedOpacity={0.5}
        animatedScale={0.94}
        accessibilityRole={"button"}
        accessibilityLabel={digit}
        style={[styles.key, { backgroundColor: colors.onSurface }, style]}
      >
        <Text textStyle={"Title_XXL"} maxFontSizeMultiplier={1.2}>
          {digit}
        </Text>
      </Touchable>
    );
  },
);

const styles = StyleSheet.create({
  key: {
    flex: 1,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
  },
});
