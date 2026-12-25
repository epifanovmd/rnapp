import { Path } from "@shopify/react-native-skia";
import React, { FC } from "react";
import { DerivedValue, useDerivedValue } from "react-native-reanimated";

import { emptyPath } from "../../core";
import { buildCandlesPath, CandlePathInput } from "./build-candle-path";
import type { CandleVariant } from "./candle-layout";

interface CandlesPathProps {
  input: DerivedValue<CandlePathInput | null>;
  isUp: boolean;
  variant: CandleVariant;
  lineWidth: number;
  color: string;
  opacity: number;
}

/** Свечи одного направления. */
export const CandlesPath: FC<CandlesPathProps> = ({
  input,
  isUp,
  variant,
  lineWidth,
  color,
  opacity,
}) => {
  const path = useDerivedValue(
    () =>
      input.value
        ? buildCandlesPath(input.value, isUp, variant, lineWidth)
        : emptyPath(),
    [input, isUp, variant, lineWidth],
  );

  return <Path path={path} color={color} opacity={opacity} />;
};
