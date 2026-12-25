import { LinearGradient, Path, vec } from "@shopify/react-native-skia";
import React, { FC } from "react";
import { DerivedValue, useDerivedValue } from "react-native-reanimated";

import { emptyPath, useChartGeometry, withOpacity } from "../../core";
import { BarPathInput, buildBarsPath } from "./build-bar-path";

interface BarColorPathProps {
  input: DerivedValue<BarPathInput | null>;
  colorIndex: number;
  color: string;
  gradientTo?: number;
}

/** Столбцы одного цвета. */
export const BarColorPath: FC<BarColorPathProps> = ({
  input,
  colorIndex,
  color,
  gradientTo,
}) => {
  const { plot } = useChartGeometry();
  const path = useDerivedValue(
    () => (input.value ? buildBarsPath(input.value, colorIndex) : emptyPath()),
    [input, colorIndex],
  );

  return (
    <Path path={path} color={color}>
      {gradientTo !== undefined && (
        <LinearGradient
          start={vec(0, plot.top)}
          end={vec(0, plot.bottom)}
          colors={[color, withOpacity(color, gradientTo)]}
        />
      )}
    </Path>
  );
};
