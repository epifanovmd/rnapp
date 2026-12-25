import { Canvas, Group, Rect, RoundedRect } from "@shopify/react-native-skia";
import React, { FC, useMemo } from "react";
import {
  GestureDetector,
  useCompetingGestures,
  usePanGesture,
  useTapGesture,
} from "react-native-gesture-handler";
import { useDerivedValue, useSharedValue } from "react-native-reanimated";

import {
  buildChunkPath,
  ChartViewport,
  createLinearScale,
  emptyPath,
  IChartSeries,
  packSeries,
  PointExtent,
  projectLine,
  scaleToDomain,
  scaleToRange,
  StackMode,
  useCanvasStyle,
  useSyncedSharedValue,
  visibleSlice,
} from "../core";
import { resolveDomain } from "../scales/compute-domain";
import {
  applyNavigatorDrag,
  centerRangeAt,
  NavigatorDragMode,
  resolveNavigatorDrag,
} from "./navigator-drag";
import { NavigatorLine } from "./NavigatorLine";

interface NavigatorCanvasProps {
  series: IChartSeries[];
  viewport: ChartViewport;
  stackMode?: StackMode;
  width: number;
  height: number;
  paddingLeft: number;
  paddingRight: number;
  lineColor?: string;
  maskColor: string;
  windowColor: string;
}

/** Зона захвата края рамки, px. */
const HANDLE_HIT = 16;
const HANDLE_WIDTH = 4;
const VERTICAL_INSET = 4;
const DEFAULT_PAN_ACTIVE_OFFSET_X: [number, number] = [-4, 4];
const DEFAULT_PAN_FAIL_OFFSET_Y: [number, number] = [-10, 10];

/** Холст навигатора: линии серий, рамка окна и её жесты. */
export const NavigatorCanvas: FC<NavigatorCanvasProps> = ({
  series,
  viewport,
  stackMode,
  width,
  height,
  paddingLeft,
  paddingRight,
  lineColor,
  maskColor,
  windowColor,
}) => {
  const canvasStyle = useCanvasStyle();
  const left = paddingLeft;
  const right = Math.max(width - paddingRight, left + 1);
  const top = VERTICAL_INSET;
  const bottom = height - VERTICAL_INSET;

  const packed = useMemo(
    () => packSeries(series, stackMode),
    [series, stackMode],
  );
  const { xMin, xMax } = packed.extent;
  const xBounds = useMemo(() => resolveDomain(xMin, xMax), [xMin, xMax]);

  const seriesShared = useSyncedSharedValue(packed.columns);
  const { start, end, boundsMin, boundsMax, worklets } = viewport;
  const { limits, range, setNow, animateTo, notify, stop, settle } = worklets;
  const fallbackMin = xBounds[0];
  const fallbackMax = xBounds[1];

  const xScale = useDerivedValue(() => {
    const min = Number.isFinite(boundsMin.value)
      ? boundsMin.value
      : fallbackMin;
    const max = Number.isFinite(boundsMax.value)
      ? boundsMax.value
      : fallbackMax;

    return createLinearScale([min, max], [left, right]);
  }, [boundsMin, boundsMax, fallbackMin, fallbackMax, left, right]);

  // У каждой оси Y своя шкала — как на основном графике.
  const yScales = useMemo(() => {
    const createYScale = ({ yMin, yMax }: PointExtent) =>
      createLinearScale(resolveDomain(yMin, yMax, { paddingRatio: 0.1 }), [
        bottom,
        top,
      ]);

    return {
      left: createYScale(packed.axisExtents.left),
      right: createYScale(packed.axisExtents.right),
    };
  }, [packed.axisExtents, bottom, top]);

  const paths = useDerivedValue(() => {
    const x = xScale.value;
    const maxPoints = Math.max(right - left, 16);

    return seriesShared.value.map(({ levels, yAxis }) => {
      const slice = visibleSlice(levels, x.d0, x.d1, maxPoints);

      return slice
        ? projectLine(
            buildChunkPath(levels[slice.level], slice, {
              curve: "linear",
              connectGaps: false,
            }),
            x,
            yScales[yAxis],
          )
        : emptyPath();
    });
  }, [seriesShared, xScale, yScales, left, right]);

  // До первых данных окно NaN — рамка на всю ширину.
  const windowLeft = useDerivedValue(() => {
    const pixel = scaleToRange(xScale.value, start.value);

    return Number.isFinite(pixel) ? Math.max(pixel, left) : left;
  }, [xScale, start, left]);

  const windowRight = useDerivedValue(() => {
    const pixel = scaleToRange(xScale.value, end.value);

    return Number.isFinite(pixel) ? Math.min(pixel, right) : right;
  }, [xScale, end, right]);

  const windowWidth = useDerivedValue(
    () => Math.max(windowRight.value - windowLeft.value, 1),
    [windowLeft, windowRight],
  );
  const leftMaskWidth = useDerivedValue(
    () => Math.max(windowLeft.value - left, 0),
    [windowLeft, left],
  );
  const rightMaskWidth = useDerivedValue(
    () => Math.max(right - windowRight.value, 0),
    [windowRight, right],
  );
  const leftHandleX = useDerivedValue(
    () => windowLeft.value - HANDLE_WIDTH / 2,
    [windowLeft],
  );
  const rightHandleX = useDerivedValue(
    () => windowRight.value - HANDLE_WIDTH / 2,
    [windowRight],
  );

  const mode = useSharedValue<NavigatorDragMode>("move");
  const { interacting } = viewport;

  const pan = usePanGesture({
    activeOffsetX: DEFAULT_PAN_ACTIVE_OFFSET_X,
    failOffsetY: DEFAULT_PAN_FAIL_OFFSET_Y,
    onBegin: event => {
      mode.value = resolveNavigatorDrag(
        event.x,
        windowLeft.value,
        windowRight.value,
        HANDLE_HIT,
      );
    },
    onActivate: event => {
      stop();
      interacting.value = true;

      if (mode.value === "jump") {
        setNow(
          centerRangeAt(
            range(),
            scaleToDomain(xScale.value, event.x),
            limits(),
          ),
        );
        mode.value = "move";
      }
    },
    onUpdate: event => {
      const x = xScale.value;
      const delta = (event.changeX / Math.max(x.r1 - x.r0, 1)) * (x.d1 - x.d0);

      setNow(applyNavigatorDrag(mode.value, range(), delta, limits()));
    },
    onDeactivate: () => {
      notify();
    },
    onFinalize: () => {
      if (interacting.value) {
        interacting.value = false;
        settle();
      }
    },
  });

  const tap = useTapGesture({
    onActivate: event => {
      animateTo(
        centerRangeAt(range(), scaleToDomain(xScale.value, event.x), limits()),
      );
    },
  });

  const gesture = useCompetingGestures(pan, tap);

  return (
    <GestureDetector gesture={gesture}>
      <Canvas style={canvasStyle}>
        {series.map((item, index) => (
          <NavigatorLine
            key={item.id}
            index={index}
            paths={paths}
            color={lineColor ?? item.color}
          />
        ))}
        <Rect
          x={left}
          y={top}
          width={leftMaskWidth}
          height={bottom - top}
          color={maskColor}
        />
        <Rect
          x={windowRight}
          y={top}
          width={rightMaskWidth}
          height={bottom - top}
          color={maskColor}
        />
        <Rect
          x={windowLeft}
          y={top}
          width={windowWidth}
          height={bottom - top}
          color={windowColor}
          style={"stroke"}
          strokeWidth={1}
        />
        <Group>
          <RoundedRect
            x={leftHandleX}
            y={top + (bottom - top) / 4}
            width={HANDLE_WIDTH}
            height={(bottom - top) / 2}
            r={2}
            color={windowColor}
          />
          <RoundedRect
            x={rightHandleX}
            y={top + (bottom - top) / 4}
            width={HANDLE_WIDTH}
            height={(bottom - top) / 2}
            r={2}
            color={windowColor}
          />
        </Group>
      </Canvas>
    </GestureDetector>
  );
};
