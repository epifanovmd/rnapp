import { useTheme } from "@shared/lib/theme";
import React, { FC, memo, useMemo } from "react";
import { StyleSheet, View, ViewProps } from "react-native";

import { Image } from "../image";
import { Text } from "../text";
import { avatarColor } from "./avatar-palette";

export interface IAvatarProps extends ViewProps {
  url?: string;
  /** Имя для инициалов и детерминированного цвета фона (когда нет url). */
  name?: string;
  size?: number;
  /** Радиус скругления; по умолчанию круг. */
  borderRadius?: number;
  /** Индикатор online-статуса. */
  online?: boolean;
}

const getInitials = (name: string): string =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(word => word[0]!.toUpperCase())
    .join("");

export const Avatar: FC<IAvatarProps> = memo(
  ({ url, name = "", size = 40, borderRadius, online, style, ...rest }) => {
    const { colors } = useTheme();
    const radius = borderRadius ?? size / 2;

    const fallbackColor = useMemo(() => avatarColor(name), [name]);

    const dotSize = Math.max(8, size / 4);

    return (
      <View style={[{ width: size, height: size }, style]} {...rest}>
        {url ? (
          <Image url={url} width={size} height={size} radius={radius} />
        ) : (
          <View
            style={[
              styles.fallback,
              {
                width: size,
                height: size,
                borderRadius: radius,
                backgroundColor: fallbackColor,
              },
            ]}
          >
            <Text color={"white"} fontSize={size * 0.4} fontWeight={"600"}>
              {getInitials(name) || "?"}
            </Text>
          </View>
        )}
        {online !== undefined && (
          <View
            style={[
              styles.status,
              {
                width: dotSize,
                height: dotSize,
                borderRadius: dotSize / 2,
                backgroundColor: online ? colors.success : colors.textTertiary,
                borderColor: colors.background,
              },
            ]}
          />
        )}
      </View>
    );
  },
);

const styles = StyleSheet.create({
  fallback: {
    alignItems: "center",
    justifyContent: "center",
  },
  status: {
    position: "absolute",
    right: 0,
    bottom: 0,
    borderWidth: 2,
  },
});
