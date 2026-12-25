import { useTheme } from "@shared/lib/theme";
import React, { FC, memo } from "react";
import { StyleSheet } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

import {
  IImageBarScrimOptions,
  resolveScrimColor,
  resolveScrimStops,
} from "./image-bar-scrim";

/**
 * Затемнение картинки `ImageBar`: сверху плотнее — под заголовком и кнопками.
 * Контур задан в координатах `viewBox`: react-native-svg на iOS запоминает
 * контур, посчитанный от первого размера, и с высотой картинки не меняет его.
 */
export const ImageBarScrim: FC<IImageBarScrimOptions> = memo(
  ({ color, opacity }) => {
    const { colors } = useTheme();
    const stopColor = resolveScrimColor(color, colors);

    return (
      <Svg
        style={StyleSheet.absoluteFill}
        viewBox={"0 0 1 1"}
        preserveAspectRatio={"none"}
        pointerEvents={"none"}
      >
        <Defs>
          <LinearGradient
            id={"imageBarScrim"}
            x1={"0"}
            y1={"0"}
            x2={"0"}
            y2={"1"}
          >
            {resolveScrimStops(opacity).map(stop => (
              <Stop
                key={stop.offset}
                offset={stop.offset}
                stopColor={stopColor}
                stopOpacity={stop.opacity}
              />
            ))}
          </LinearGradient>
        </Defs>
        <Rect width={1} height={1} fill={"url(#imageBarScrim)"} />
      </Svg>
    );
  },
);
