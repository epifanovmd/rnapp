import { useTheme } from "@shared/lib/theme";
import React, { FC, memo, useEffect } from "react";
import { StyleProp, StyleSheet, View, ViewStyle } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

export interface IPinPadDotProps {
  filled: boolean;
  error: boolean;
  style?: StyleProp<ViewStyle>;
}

const DOT_SIZE = 14;
const FILL_DURATION = 120;

/** Точка индикатора: контур в покое, заливка у введённой цифры. */
export const PinPadDot: FC<IPinPadDotProps> = memo(
  ({ filled, error, style }) => {
    const { colors } = useTheme();
    const progress = useSharedValue(filled ? 1 : 0);
    const color = error ? colors.danger : colors.primary;

    useEffect(() => {
      progress.value = withTiming(filled ? 1 : 0, { duration: FILL_DURATION });
    }, [filled, progress]);

    const fillStyle = useAnimatedStyle(() => ({
      opacity: progress.value,
      transform: [{ scale: progress.value }],
    }));

    return (
      <View
        style={[
          styles.dot,
          { borderColor: error || filled ? color : colors.textTertiary },
          style,
        ]}
      >
        <Animated.View
          style={[styles.fill, { backgroundColor: color }, fillStyle]}
        />
      </View>
    );
  },
);

const styles = StyleSheet.create({
  dot: {
    width: DOT_SIZE,
    height: DOT_SIZE,
    borderRadius: 999,
    borderWidth: 1.5,
  },
  fill: {
    flex: 1,
    margin: -1.5,
    borderRadius: 999,
  },
});
