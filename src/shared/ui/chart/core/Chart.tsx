import React, { FC, useCallback, useMemo, useState } from "react";
import { LayoutChangeEvent, StyleSheet, View } from "react-native";
import {
  useCompetingGestures,
  useExclusiveGestures,
  useSimultaneousGestures,
} from "react-native-gesture-handler";
import { useAnimatedReaction, useSharedValue } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { ChartAccessibility } from "./accessibility";
import { ChartCanvas } from "./ChartCanvas";
import { ChartProvider } from "./ChartProvider";
import { PointPressHandler, useViewportEvents } from "./events";
import { useChartInteraction } from "./interaction/useChartInteraction";
import { useChartTap } from "./interaction/useChartTap";
import { useViewportGestures } from "./interaction/useViewportGestures";
import { ChartPlaceholder, resolveChartStatus } from "./status";
import { ChartThemeContext, useResolvedChartTheme } from "./theme";
import {
  ChartDimensions,
  ChartPadding,
  ChartProps,
  ChartYAxisOptions,
  ChartZoomOptions,
} from "./types";
import { resolvePlotRect } from "./utils/plot-rect";
import { useChartViewport } from "./viewport/useChartViewport";
import { OffscreenFreeze } from "./visibility";

const DEFAULT_PADDING: ChartPadding = {
  top: 36,
  right: 16,
  bottom: 36,
  left: 16,
};
const DEFAULT_HEIGHT = 220;

/** Непрозрачность графика, пока обновляются его данные. */
const REFRESHING_OPACITY = 0.4;

// Вынесены из дефолтов параметров — новый массив на каждый рендер сломал бы мемоизацию usePanGesture.
const DEFAULT_PAN_ACTIVE_OFFSET_X: [number, number] = [-8, 8];
const DEFAULT_PAN_FAIL_OFFSET_Y: [number, number] = [-8, 8];

const DEFAULT_ZOOM: Required<ChartZoomOptions> = {
  pan: true,
  pinch: true,
  doubleTap: true,
  doubleTapFactor: 2,
  inertia: true,
  inspectDelay: 250,
};

/**
 * Главный компонент графика: layout, жесты, окно просмотра и слои на Skia +
 * Reanimated. С `zoom` — прокрутка, зум двумя пальцами и двойной тап, а
 * перекрестие — по долгому нажатию.
 */
export const Chart: FC<ChartProps> = ({
  series,
  width: widthProp,
  height: heightProp,
  padding: paddingProp,
  xDomain,
  yDomain,
  beginAtZero,
  yInclude,
  yNice,
  animateYDomain,
  rightAxis,
  viewport: viewportProp,
  zoom: zoomProp = false,
  activeSeriesId,
  dimmedOpacity,
  theme: themeOverrides,
  stackMode,
  xBandInset,
  xPaddingRatio,
  yPaddingRatio,
  xReverse,
  yReverse,
  loading = false,
  renderLoading,
  renderEmpty,
  emptyText = "Нет данных",
  accessible = true,
  accessibilityLabel = "График",
  getAccessibilityValue,
  interactive = true,
  panActivationDistance = 0,
  panActiveOffsetX = DEFAULT_PAN_ACTIVE_OFFSET_X,
  panFailOffsetY = DEFAULT_PAN_FAIL_OFFSET_Y,
  twoFingerEnabled = false,
  onActiveChange,
  onChange,
  onPointPress,
  onPanStart,
  onPanEnd,
  onZoomStart,
  onZoomEnd,
  onReachStart,
  onReachEnd,
  reachThreshold,
  children,
  overlay,
}) => {
  const theme = useResolvedChartTheme(themeOverrides);
  const [measuredWidth, setMeasuredWidth] = useState(widthProp ?? 0);

  const onLayout = useCallback((event: LayoutChangeEvent) => {
    const nextWidth = event.nativeEvent.layout.width;

    setMeasuredWidth(previous =>
      previous === nextWidth ? previous : nextWidth,
    );
  }, []);

  const width = widthProp ?? measuredWidth;
  const height = heightProp ?? DEFAULT_HEIGHT;

  const padding = useMemo<ChartPadding>(
    () => ({ ...DEFAULT_PADDING, ...paddingProp }),
    [paddingProp],
  );

  const dimensions = useMemo<ChartDimensions>(
    () => ({
      width,
      height,
      padding,
      plotWidth: Math.max(width - padding.left - padding.right, 0),
      plotHeight: Math.max(height - padding.top - padding.bottom, 0),
    }),
    [width, height, padding],
  );

  const zoom = useMemo<Required<ChartZoomOptions>>(
    () =>
      zoomProp === false
        ? { ...DEFAULT_ZOOM, pan: false, pinch: false, doubleTap: false }
        : { ...DEFAULT_ZOOM, ...(zoomProp === true ? {} : zoomProp) },
    [zoomProp],
  );
  const zoomEnabled = interactive && zoomProp !== false;

  const internalViewport = useChartViewport();
  const viewport = viewportProp ?? internalViewport;

  const plot = useMemo(() => resolvePlotRect(dimensions), [dimensions]);

  const navigating = useSharedValue(false);

  const interaction = useChartInteraction(dimensions, {
    enabled: interactive,
    minDistance: panActivationDistance,
    activeOffsetX: panActiveOffsetX,
    failOffsetY: panFailOffsetY,
    twoFingerEnabled,
    activateAfterLongPress: zoomEnabled ? zoom.inspectDelay : 0,
    navigating,
  });

  const navigation = useViewportGestures(viewport, {
    enabled: zoomEnabled,
    zoom,
    plot,
    xReverse: xReverse ?? false,
    inspecting: interaction.isActive,
    navigating,
    activeOffsetX: panActiveOffsetX,
    failOffsetY: panFailOffsetY,
  });

  const { gesture: tapGesture, tap } = useChartTap(interactive);
  // Одиночное нажатие ждёт, не окажется ли оно двойным.
  const tapGestures = useExclusiveGestures(navigation.doubleTap, tapGesture);

  const viewportGestures = useSimultaneousGestures(
    navigation.pan,
    navigation.pinch,
  );
  const gesture = useCompetingGestures(
    interaction.gesture,
    viewportGestures,
    tapGestures,
  );

  const { interacting } = viewport;
  const { settle } = viewport.worklets;
  const { panActive, pinchActive } = navigation;
  const inspecting = interaction.isActive;

  // С зумом, пока идёт жест (вкл. инерцию и перекрестие), окно не едет за
  // live-данными; без зума окно всегда на всех данных.
  useAnimatedReaction(
    () =>
      zoomEnabled && (inspecting.value || panActive.value || pinchActive.value),
    (next, previous) => {
      if (next === previous) return;
      interacting.value = next;
      if (!next && previous) settle();
    },
    [zoomEnabled, inspecting, panActive, pinchActive, interacting, settle],
  );

  useViewportEvents(
    viewport,
    { pan: panActive, pinch: pinchActive },
    {
      onPanStart,
      onPanEnd,
      onZoomStart,
      onZoomEnd,
      onReachStart,
      onReachEnd,
      reachThreshold,
    },
  );

  const baseInteractionState = useMemo(
    () => ({
      touchX: interaction.touchX,
      touchY: interaction.touchY,
      isActive: interaction.isActive,
      touchX2: interaction.touchX2,
      touchY2: interaction.touchY2,
      isSecondActive: interaction.isSecondActive,
      tap,
    }),
    [
      interaction.touchX,
      interaction.touchY,
      interaction.isActive,
      interaction.touchX2,
      interaction.touchY2,
      interaction.isSecondActive,
      tap,
    ],
  );

  useAnimatedReaction(
    () => interaction.isActive.value,
    (next, previous) => {
      if (next !== previous && onActiveChange) {
        scheduleOnRN(onActiveChange, next);
      }
    },
    [interaction.isActive, onActiveChange],
  );

  const leftAxis: ChartYAxisOptions = {
    beginAtZero,
    nice: yNice,
    paddingRatio: yPaddingRatio,
    reverse: yReverse,
    animate: animateYDomain,
  };
  const yAxes = {
    left: { ...leftAxis, domain: yDomain, include: yInclude },
    right: { ...leftAxis, ...rightAxis },
  };

  const status = useMemo(
    () => resolveChartStatus(series, loading),
    [series, loading],
  );
  const opacity = status === "refreshing" ? REFRESHING_OPACITY : 1;
  const ready = dimensions.width > 0 && dimensions.height > 0;

  return (
    <OffscreenFreeze
      style={{ width: widthProp, height, opacity }}
      onLayout={onLayout}
    >
      {ready && (status === "loading" || status === "empty") && (
        <ChartPlaceholder
          status={status}
          plot={plot}
          label={accessibilityLabel}
          emptyText={emptyText}
          renderLoading={renderLoading}
          renderEmpty={renderEmpty}
        />
      )}
      {ready && (status === "ready" || status === "refreshing") && (
        <ChartAccessibility
          series={series}
          viewport={viewport}
          accessible={accessible}
          label={accessibilityLabel}
          getValue={getAccessibilityValue}
        >
          <ChartProvider
            series={series}
            dimensions={dimensions}
            xDomain={xDomain}
            yAxes={yAxes}
            viewport={viewport}
            activeSeriesId={activeSeriesId}
            dimmedOpacity={dimmedOpacity}
            stackMode={stackMode}
            xBandInset={xBandInset}
            xPaddingRatio={xPaddingRatio}
            xReverse={xReverse}
            interaction={baseInteractionState}
            onChange={onChange}
          >
            <ChartThemeContext.Provider value={theme}>
              <ChartCanvas gesture={gesture}>{children}</ChartCanvas>
              {onPointPress && (
                <PointPressHandler onPointPress={onPointPress} />
              )}
              {overlay && (
                <View
                  style={StyleSheet.absoluteFill}
                  pointerEvents={"box-none"}
                >
                  {overlay}
                </View>
              )}
            </ChartThemeContext.Provider>
          </ChartProvider>
        </ChartAccessibility>
      )}
    </OffscreenFreeze>
  );
};
