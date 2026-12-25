import React, { useCallback, useMemo } from "react";
import { useDerivedValue } from "react-native-reanimated";

import {
  matchChartFont,
  useChartGeometry,
  useChartSeries,
  useChartTapEffect,
  useChartTheme,
} from "../../core";
import { buildMarkerBody } from "./build-marker-body";
import { Marker } from "./Marker";
import { findMarkerAt } from "./marker-geometry";
import { resolveMarkerPosition } from "./resolve-marker-position";
import type { MarkerLayerProps } from "./types";

/** Маркеры на точках серий, значениях или пикселях; с `onMarkerPress` — нажимаются. */
export const MarkerLayer = React.memo(
  ({
    visible = true,
    markers,
    defaultRadius = 4,
    renderMarker,
    onMarkerPress,
    hitSlop = 12,
    activeId,
    activeScale = 1.5,
    labelColor: labelColorProp,
    labelFontSize: labelFontSizeProp,
    labelFontFamily: labelFontFamilyProp,
  }: MarkerLayerProps) => {
    const theme = useChartTheme();
    const labelColor = labelColorProp ?? theme.labelColor;
    const labelFontSize = labelFontSizeProp ?? theme.fontSize;
    const labelFontFamily = labelFontFamilyProp ?? theme.fontFamily;
    const { seriesShared } = useChartSeries();
    const { xScale, yScales, dimensions } = useChartGeometry();
    const font = useMemo(
      () => matchChartFont(labelFontFamily, labelFontSize),
      [labelFontFamily, labelFontSize],
    );
    const bodies = useMemo(
      () => markers.map(marker => buildMarkerBody(marker, defaultRadius)),
      [markers, defaultRadius],
    );
    const contents = useMemo(
      () =>
        markers.map(
          (marker, index) =>
            renderMarker?.({
              marker,
              isActive: marker.id === activeId,
              radius: bodies[index].radius,
            }) ?? null,
        ),
      [markers, bodies, renderMarker, activeId],
    );
    const targets = useMemo(
      () =>
        bodies.map(({ radius, target }, index) =>
          contents[index] ? { radius, offsetX: 0, offsetY: 0 } : target,
        ),
      [bodies, contents],
    );

    // Все позиции разрешаются на UI-потоке — пересчёт без JS-бриджа.
    const { left, right } = yScales;
    const positions = useDerivedValue(
      () =>
        markers.map(marker =>
          resolveMarkerPosition(
            marker.anchor,
            seriesShared.value,
            xScale.value,
            { left: left.value, right: right.value },
            dimensions.padding,
          ),
        ),
      [markers, seriesShared, xScale, left, right, dimensions.padding],
    );

    const hitTest = useCallback(
      (x: number, y: number) => {
        "worklet";

        return findMarkerAt(positions.value, targets, x, y, hitSlop);
      },
      [positions, targets, hitSlop],
    );
    const handlePress = useCallback(
      (index: number) => {
        const marker = markers[index];

        if (marker) onMarkerPress?.(marker);
      },
      [markers, onMarkerPress],
    );

    useChartTapEffect(hitTest, handlePress, visible && !!onMarkerPress);

    if (!visible) {
      return null;
    }

    return (
      <>
        {markers.map((marker, index) => (
          <Marker
            key={marker.id}
            marker={marker}
            index={index}
            positions={positions}
            body={bodies[index]}
            isActive={marker.id === activeId}
            activeScale={activeScale}
            font={font}
            fontSize={labelFontSize}
            labelColor={labelColor}
          >
            {contents[index]}
          </Marker>
        ))}
      </>
    );
  },
);
