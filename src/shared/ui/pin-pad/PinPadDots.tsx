import React, { FC, memo, useEffect } from "react";
import { StyleProp, StyleSheet, ViewStyle } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from "react-native-reanimated";

import { PinPadDot } from "./PinPadDot";

export interface IPinPadDotsProps {
  length: number;
  /** Сколько цифр введено. */
  filledCount: number;
  /** Включение ошибки встряхивает ряд. */
  error: boolean;
  dotStyle?: StyleProp<ViewStyle>;
}

const SHAKE_OFFSETS = [-10, 10, -6, 6, 0];
const SHAKE_STEP_DURATION = 60;

/** Индикатор набора; скринридеру сообщает количество цифр, но не код. */
export const PinPadDots: FC<IPinPadDotsProps> = memo(
  ({ length, filledCount, error, dotStyle }) => {
    const offset = useSharedValue(0);

    useEffect(() => {
      if (!error) return;

      offset.value = withSequence(
        ...SHAKE_OFFSETS.map(value =>
          withTiming(value, { duration: SHAKE_STEP_DURATION }),
        ),
      );
    }, [error, offset]);

    const shakeStyle = useAnimatedStyle(() => ({
      transform: [{ translateX: offset.value }],
    }));

    return (
      <Animated.View
        accessible
        accessibilityLabel={`Введено цифр: ${filledCount} из ${length}`}
        accessibilityLiveRegion={"polite"}
        style={[styles.row, shakeStyle]}
      >
        {Array.from({ length }, (_, index) => (
          <PinPadDot
            key={index}
            filled={index < filledCount}
            error={error}
            style={dotStyle}
          />
        ))}
      </Animated.View>
    );
  },
);

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    gap: 18,
  },
});
