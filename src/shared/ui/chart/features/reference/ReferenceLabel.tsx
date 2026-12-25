import { Group, RoundedRect, Text } from "@shopify/react-native-skia";
import React, { FC, useMemo } from "react";
import { DerivedValue, useDerivedValue } from "react-native-reanimated";

import {
  LABEL_PADDING_X,
  LABEL_PADDING_Y,
  matchChartFont,
  useChartGeometry,
  useChartTheme,
} from "../../core";
import type { ReferenceAxis, referenceLabelOrigin } from "./reference-geometry";
import type { ReferenceLabelProps } from "./types";

interface ReferenceLabelNodeProps extends ReferenceLabelProps {
  label: string;
  axis: ReferenceAxis;
  /** Пиксель линии; `null` — за краем графика. */
  pixel: DerivedValue<number | null>;
  color: string;
  /** Где стоит подпись относительно `pixel` — у линии и у зоны по-разному. */
  resolveOrigin: typeof referenceLabelOrigin;
}

/** Подпись у пороговой линии или края зоны. */
export const ReferenceLabel: FC<ReferenceLabelNodeProps> = ({
  label,
  axis,
  pixel,
  color,
  resolveOrigin,
  labelPosition = "start",
  labelTextColor = color,
  labelBackground,
  labelFontSize: labelFontSizeProp,
  labelFontFamily: labelFontFamilyProp,
}) => {
  const theme = useChartTheme();
  const labelFontSize = labelFontSizeProp ?? theme.fontSize;
  const labelFontFamily = labelFontFamilyProp ?? theme.fontFamily;
  const { plot } = useChartGeometry();
  const font = useMemo(
    () => matchChartFont(labelFontFamily, labelFontSize),
    [labelFontFamily, labelFontSize],
  );
  const paddingX = labelBackground ? LABEL_PADDING_X : 0;
  const size = useMemo(
    () => ({
      width: font.measureText(label).width + paddingX * 2,
      height: labelFontSize + LABEL_PADDING_Y * 2,
    }),
    [font, label, paddingX, labelFontSize],
  );

  const transform = useDerivedValue(() => {
    const { x, y } = resolveOrigin(
      axis,
      pixel.value ?? 0,
      plot,
      size,
      labelPosition,
    );

    return [{ translateX: x }, { translateY: y }];
  }, [resolveOrigin, axis, pixel, plot, size, labelPosition]);
  const opacity = useDerivedValue(
    () => (pixel.value === null ? 0 : 1),
    [pixel],
  );

  return (
    <Group transform={transform} opacity={opacity}>
      {labelBackground && (
        <RoundedRect
          x={0}
          y={0}
          width={size.width}
          height={size.height}
          r={4}
          color={labelBackground}
        />
      )}
      <Text
        x={paddingX}
        y={size.height / 2 + labelFontSize * 0.35}
        text={label}
        font={font}
        color={labelTextColor}
      />
    </Group>
  );
};
