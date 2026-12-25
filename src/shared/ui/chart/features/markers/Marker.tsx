import { Group, Path, Text } from "@shopify/react-native-skia";
import React, { FC, ReactNode } from "react";
import {
  DerivedValue,
  useDerivedValue,
  withTiming,
} from "react-native-reanimated";

import type { SkFont } from "../../core";
import type { MarkerBody } from "./build-marker-body";
import type { ChartMarker } from "./types";

/** Зазор подписи от маркера, px. */
const LABEL_GAP = 4;
const ACTIVE_DURATION = 150;

interface MarkerProps {
  marker: ChartMarker;
  index: number;
  /** Пиксельные позиции маркеров; `null` — вне окна или данных. */
  positions: DerivedValue<({ x: number; y: number } | null)[]>;
  body: MarkerBody;
  /** Своё содержимое вместо формы и подписи. */
  children?: ReactNode;
  isActive: boolean;
  activeScale: number;
  font: SkFont;
  fontSize: number;
  labelColor: string;
}

/** Маркер: форма постоянна, на кадр меняется только её место. */
export const Marker: FC<MarkerProps> = ({
  marker,
  index,
  positions,
  body,
  children,
  isActive,
  activeScale,
  font,
  fontSize,
  labelColor,
}) => {
  const {
    style = "fill",
    color,
    strokeWidth = 2,
    borderColor,
    borderWidth = 2,
    label,
    labelPosition = "top",
  } = marker;

  const scale = useDerivedValue(
    () => withTiming(isActive ? activeScale : 1, { duration: ACTIVE_DURATION }),
    [isActive, activeScale],
  );
  const position = useDerivedValue(
    () => positions.value[index] ?? null,
    [positions, index],
  );
  const place = useDerivedValue(
    () => [
      { translateX: position.value?.x ?? 0 },
      { translateY: position.value?.y ?? 0 },
    ],
    [position],
  );
  const zoom = useDerivedValue(() => [{ scale: scale.value }], [scale]);
  const opacity = useDerivedValue(() => (position.value ? 1 : 0), [position]);

  // С запасом под увеличение: подпись стоит на месте, когда маркер выбран.
  const labelY =
    labelPosition === "top"
      ? body.bounds.top * activeScale - LABEL_GAP
      : body.bounds.bottom * activeScale + LABEL_GAP + fontSize;

  return (
    <Group transform={place} opacity={opacity}>
      <Group transform={zoom}>
        {children ?? (
          <>
            <Path
              path={body.path}
              color={color}
              style={style}
              strokeWidth={style === "stroke" ? strokeWidth : undefined}
            />
            {borderColor && (
              <Path
                path={body.path}
                color={borderColor}
                style={"stroke"}
                strokeWidth={borderWidth}
              />
            )}
          </>
        )}
      </Group>
      {label && !children && (
        <Text
          x={-font.measureText(label).width / 2}
          y={labelY}
          text={label}
          font={font}
          color={marker.labelColor ?? labelColor}
        />
      )}
    </Group>
  );
};
