import React, { useCallback, useMemo } from "react";
import haptic from "react-native-haptic-feedback";

import {
  DASH_PRESETS,
  defaultLabelFormatter,
  matchChartFont,
  useChartActiveIndices,
  useChartGeometry,
  useChartGesture,
  useChartSeries,
  useChartTheme,
  useIndicesEffect,
} from "../../core";
import { CrosshairLine } from "./CrosshairLine";
import { FreeCrosshair } from "./FreeCrosshair";
import type { CrosshairLayerProps } from "./types";

export const CrosshairLayer = React.memo(
  ({
    visible = true,
    color: colorProp,
    strokeWidth = 1,
    markerRadius = 5,
    showMarkers = true,
    showVerticalLine = true,
    showHorizontalLines = true,
    horizontalLineColor,
    lineType = "solid",
    dashArray,
    showXLabel = false,
    xLabelPosition = "bottom",
    xLabelFormatter = defaultLabelFormatter,
    showYLabels = false,
    yLabelPosition,
    labelSideX,
    labelSideY,
    yLabelFormatter = defaultLabelFormatter,
    labelFontSize: labelFontSizeProp,
    labelFontFamily: labelFontFamilyProp,
    labelBackground: labelBackgroundProp,
    labelTextColor: labelTextColorProp,
    snap = true,
    haptics = false,
    showSecondTouch = true,
    secondLineColor,
  }: CrosshairLayerProps) => {
    const theme = useChartTheme();
    const color = colorProp ?? theme.crosshairColor;
    const labelFontSize = labelFontSizeProp ?? theme.fontSize;
    const labelFontFamily = labelFontFamilyProp ?? theme.fontFamily;
    const labelBackground = labelBackgroundProp ?? theme.tooltipBackground;
    const labelTextColor = labelTextColorProp ?? theme.tooltipTextColor;
    const { series, seriesShared } = useChartSeries();
    const { dimensions, xScale, yScales } = useChartGeometry();
    const { touchX, isActive, touchX2, isSecondActive } = useChartGesture();
    const { activeIndices, activeIndices2 } = useChartActiveIndices();
    const intervals = dashArray ?? DASH_PRESETS[lineType];

    const font = useMemo(
      () => matchChartFont(labelFontFamily, labelFontSize),
      [labelFontFamily, labelFontSize],
    );

    const secondColor = secondLineColor ?? color;

    const sharedLineProps = useMemo(
      () => ({
        series,
        seriesShared,
        dimensions,
        xScale,
        yScales,
        strokeWidth,
        markerRadius,
        showVerticalLine,
        showMarkers,
        showHorizontalLines,
        horizontalLineColor,
        labelSideX,
        labelSideY,
        dashIntervals: intervals,
        showXLabel,
        xLabelPosition,
        xLabelFormatter,
        showYLabels,
        yLabelPosition,
        yLabelFormatter,
        font,
        fontSize: labelFontSize,
        labelBackground,
        labelTextColor,
      }),
      [
        series,
        seriesShared,
        dimensions,
        xScale,
        yScales,
        strokeWidth,
        markerRadius,
        showVerticalLine,
        showMarkers,
        showHorizontalLines,
        horizontalLineColor,
        labelSideX,
        labelSideY,
        intervals,
        showXLabel,
        xLabelPosition,
        xLabelFormatter,
        showYLabels,
        yLabelPosition,
        yLabelFormatter,
        font,
        labelFontSize,
        labelBackground,
        labelTextColor,
      ],
    );

    const triggerHaptic = useCallback((indices: number[]) => {
      if ((indices[0] ?? -1) >= 0) haptic.trigger("selection");
    }, []);

    useIndicesEffect(activeIndices, triggerHaptic, visible && snap && haptics);

    if (!visible || !font) {
      return null;
    }

    if (!snap) {
      return (
        <FreeCrosshair
          showVerticalLine={showVerticalLine}
          showHorizontalLines={showHorizontalLines}
          showXLabel={showXLabel}
          showYLabels={showYLabels}
          xLabelPosition={xLabelPosition}
          yLabelPosition={yLabelPosition}
          xLabelFormatter={xLabelFormatter}
          yLabelFormatter={yLabelFormatter}
          labelSideX={labelSideX}
          labelSideY={labelSideY}
          strokeWidth={strokeWidth}
          color={color}
          horizontalLineColor={horizontalLineColor}
          labelBackground={labelBackground}
          labelTextColor={labelTextColor}
          font={font}
          fontSize={labelFontSize}
          dashIntervals={intervals}
        />
      );
    }

    return (
      <>
        <CrosshairLine
          {...sharedLineProps}
          touchX={touchX}
          active={isActive}
          activeIndices={activeIndices}
          color={color}
        />
        {showSecondTouch && (
          <CrosshairLine
            {...sharedLineProps}
            touchX={touchX2}
            active={isSecondActive}
            activeIndices={activeIndices2}
            color={secondColor}
          />
        )}
      </>
    );
  },
);
