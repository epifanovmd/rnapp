import { Glyphs } from "@shopify/react-native-skia";
import React, { FC, useCallback, useEffect, useMemo, useRef } from "react";
import {
  DerivedValue,
  useAnimatedReaction,
  useDerivedValue,
  useSharedValue,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import {
  hasValue,
  IChartSeries,
  layoutGlyphs,
  matchChartFont,
  shapeGlyphs,
  useChartTheme,
} from "../../core";
import {
  BarValues,
  barValuesKey,
  NO_BAR_VALUES,
  placeBarValues,
} from "./bar-values";
import type { BarPathInput } from "./build-bar-path";
import type { BarValuesOptions } from "./types";

interface BarValueLabelsProps extends BarValuesOptions {
  series: IChartSeries;
  input: DerivedValue<BarPathInput | null>;
}

/**
 * Подписи значений серии. Тексты готовит JS участками видимых столбцов, места
 * считаются на UI-потоке.
 */
export const BarValueLabels: FC<BarValueLabelsProps> = ({
  series,
  input,
  format,
  color: colorProp,
  fontSize: fontSizeProp,
  fontFamily: fontFamilyProp,
}) => {
  const theme = useChartTheme();
  const color = colorProp ?? theme.labelColor;
  const fontSize = fontSizeProp ?? theme.fontSize - 1;
  const fontFamily = fontFamilyProp ?? theme.fontFamily;
  const font = useMemo(
    () => matchChartFont(fontFamily, fontSize),
    [fontFamily, fontSize],
  );
  const values = useSharedValue<BarValues>(NO_BAR_VALUES);
  const keyRef = useRef("");

  const update = useCallback(
    (key: string) => {
      keyRef.current = key;

      if (key === "") {
        values.value = NO_BAR_VALUES;

        return;
      }

      const [from, to] = key.split(":").map(Number);

      values.value = {
        from,
        runs: series.data
          .slice(from, to + 1)
          .map(datum =>
            hasValue(datum)
              ? shapeGlyphs(font, format?.(datum, series) ?? String(datum.y))
              : null,
          ),
      };
    },
    [values, series, font, format],
  );

  // Новые данные, шрифт или форматтер — переподписать показанный участок.
  useEffect(() => {
    if (keyRef.current !== "") update(keyRef.current);
  }, [update]);

  const key = useDerivedValue(
    () => (input.value ? barValuesKey(input.value.frame) : ""),
    [input],
  );

  useAnimatedReaction(
    () => key.value,
    (next, previous) => {
      if (next !== previous) scheduleOnRN(update, next);
    },
    [key, update],
  );

  const glyphs = useDerivedValue(() => {
    const current = input.value;

    if (!current) return [];

    return layoutGlyphs(
      values.value.runs,
      placeBarValues(
        values.value,
        current.level,
        current.frame,
        current.xScale,
        current.yScale,
        current.baselineY,
        fontSize,
      ),
    );
  }, [input, values, fontSize]);

  return <Glyphs x={0} y={0} glyphs={glyphs} font={font} color={color} />;
};
