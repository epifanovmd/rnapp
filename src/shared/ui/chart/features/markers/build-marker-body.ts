import { Skia, SkPath } from "@shopify/react-native-skia";

import {
  boundsTarget,
  MarkerBounds,
  markerBounds,
  markerShapePath,
  MarkerTarget,
} from "./marker-geometry";
import type { ChartMarker } from "./types";

/** Готовая к отрисовке форма маркера. */
export interface MarkerBody {
  path: SkPath;
  radius: number;
  bounds: MarkerBounds;
  target: MarkerTarget;
}

/** Форма маркера: свой SVG-путь или готовая; неразобранный путь — готовая. */
export const buildMarkerBody = (
  { path, shape = "circle", radius }: ChartMarker,
  defaultRadius: number,
): MarkerBody => {
  const ownRadius = radius ?? defaultRadius;
  const custom = path === undefined ? null : Skia.Path.MakeFromSVGString(path);

  if (custom) {
    const { x, y, width, height } = custom.computeTightBounds();
    const bounds = { left: x, right: x + width, top: y, bottom: y + height };

    return {
      path: custom,
      radius: ownRadius,
      bounds,
      target: boundsTarget(bounds),
    };
  }

  const bounds = markerBounds(shape, ownRadius);

  return {
    path:
      Skia.Path.MakeFromSVGString(markerShapePath(shape, ownRadius)) ??
      Skia.PathBuilder.Make().detach(),
    radius: ownRadius,
    bounds,
    target: boundsTarget(bounds),
  };
};
