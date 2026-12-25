import { Path } from "@shopify/react-native-skia";
import React, { FC } from "react";
import { DerivedValue, useDerivedValue } from "react-native-reanimated";

import { emptyPath, useChartActiveIndices } from "../../core";
import { BarPathInput, buildBarPath } from "./build-bar-path";

interface BarActivePathProps {
  input: DerivedValue<BarPathInput | null>;
  /** Место серии в `Chart.series`. */
  seriesIndex: number;
  colors: string[];
}

/** Столбец под перекрестием — поверх приглушённых остальных. */
export const BarActivePath: FC<BarActivePathProps> = ({
  input,
  seriesIndex,
  colors,
}) => {
  const { activeIndices } = useChartActiveIndices();

  // Индекс точки → индекс столбца уровня: на уровне `k` слито `2^k` точек.
  const barIndex = useDerivedValue(() => {
    const point = activeIndices.value[seriesIndex] ?? -1;

    return point < 0 || !input.value
      ? -1
      : Math.floor(point / Math.pow(2, input.value.frame.level));
  }, [activeIndices, seriesIndex, input]);

  const path = useDerivedValue(
    () =>
      barIndex.value >= 0 && input.value
        ? buildBarPath(input.value, barIndex.value)
        : emptyPath(),
    [barIndex, input],
  );
  const color = useDerivedValue(
    () => colors[input.value?.level.colors?.[barIndex.value] ?? 0] ?? colors[0],
    [colors, input, barIndex],
  );

  return <Path path={path} color={color} />;
};
