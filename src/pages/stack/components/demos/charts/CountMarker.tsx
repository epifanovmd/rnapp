import { matchChartFont } from "@shared/ui/chart";
import { Circle, Text } from "@shopify/react-native-skia";
import React, { FC, useMemo } from "react";

const FONT_SIZE = 11;

interface ICountMarkerProps {
  count: number;
  radius: number;
  color: string;
  borderColor: string;
}

/** Число событий в кружке — содержимое маркера графика. */
export const CountMarker: FC<ICountMarkerProps> = ({
  count,
  radius,
  color,
  borderColor,
}) => {
  const font = useMemo(() => matchChartFont("System", FONT_SIZE), []);
  const text = String(count);

  return (
    <>
      <Circle cx={0} cy={0} r={radius} color={color} />
      <Circle
        cx={0}
        cy={0}
        r={radius}
        color={borderColor}
        style={"stroke"}
        strokeWidth={1.5}
      />
      <Text
        x={-font.measureText(text).width / 2}
        y={FONT_SIZE * 0.36}
        text={text}
        font={font}
        color={borderColor}
      />
    </>
  );
};
