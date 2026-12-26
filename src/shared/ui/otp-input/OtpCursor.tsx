import { useTheme } from "@shared/lib/theme";
import React, { FC, memo, useEffect } from "react";
import { StyleSheet } from "react-native";
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";

const HOLD_DURATION = 450;
const FADE_DURATION = 120;

/** Мигающий курсор активной пустой ячейки. */
export const OtpCursor: FC = memo(() => {
  const { colors } = useTheme();
  const opacity = useSharedValue(1);

  useEffect(() => {
    opacity.value = withRepeat(
      withSequence(
        withDelay(HOLD_DURATION, withTiming(0, { duration: FADE_DURATION })),
        withDelay(HOLD_DURATION, withTiming(1, { duration: FADE_DURATION })),
      ),
      -1,
    );

    return () => cancelAnimation(opacity);
  }, [opacity]);

  const animatedStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));

  return (
    <Animated.View
      style={[
        styles.cursor,
        { backgroundColor: colors.primary },
        animatedStyle,
      ]}
    />
  );
});

const styles = StyleSheet.create({
  cursor: {
    width: 2,
    height: 24,
    borderRadius: 1,
  },
});
