import { Path, SkPath } from "@shopify/react-native-skia";
import React, { FC } from "react";
import { DerivedValue, useDerivedValue } from "react-native-reanimated";

import { emptyPath } from "../core";

interface NavigatorLineProps {
  index: number;
  paths: DerivedValue<SkPath[]>;
  color: string;
}

/** Линия серии в навигаторе — путь по индексу из общего derived-массива. */
export const NavigatorLine: FC<NavigatorLineProps> = ({
  index,
  paths,
  color,
}) => {
  const path = useDerivedValue(
    () => paths.value[index] ?? emptyPath(),
    [paths, index],
  );

  return (
    <Path
      path={path}
      style={"stroke"}
      strokeWidth={1}
      color={color}
      opacity={0.7}
    />
  );
};
