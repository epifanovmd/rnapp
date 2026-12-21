import React, { FC, memo, useState } from "react";
import { StyleProp, StyleSheet, View, ViewStyle } from "react-native";
import { useAnimatedReaction } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { Text } from "../../text";
import { useCarousel } from "../carousel-context";

export interface ICarouselCounterProps {
  /** Угол размещения поверх карусели. */
  position?: "top-left" | "top-right";
  inset?: number;
  style?: StyleProp<ViewStyle>;
}

/** Счётчик «3 / 5» поверх карусели. */
export const CarouselCounter: FC<ICarouselCounterProps> = memo(
  ({ position = "top-right", inset = 8, style }) => {
    const { progress, count, initialIndex } = useCarousel();
    const [index, setIndex] = useState(initialIndex);

    useAnimatedReaction(
      () => Math.round(progress.value) % count,
      (current, previous) => {
        if (current !== previous) {
          scheduleOnRN(setIndex, current);
        }
      },
      [count],
    );

    return (
      <View
        pointerEvents={"none"}
        style={[
          styles.container,
          { top: inset },
          position === "top-right" ? { right: inset } : { left: inset },
          style,
        ]}
      >
        <Text color={"white"} textStyle={"Caption_M2"}>
          {`${index + 1} / ${count}`}
        </Text>
      </View>
    );
  },
);

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    zIndex: 1,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    // Подложка поверх медиа: тёмная заливка и светлый контур — видна и на светлом,
    // и на тёмном кадре.
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255, 255, 255, 0.3)",
  },
});
