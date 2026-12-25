/** Форма маркера; у `"pin"` острие стоит на точке, остальные — по центру. */
export type MarkerShape = "circle" | "square" | "diamond" | "triangle" | "pin";

/** Высота булавки в радиусах её головки. */
const PIN_HEIGHT = 2.6;

/** Контур формы вокруг нуля — строка SVG-пути. */
export const markerShapePath = (shape: MarkerShape, radius: number): string => {
  const r = radius;

  switch (shape) {
    case "circle":
      return `M${-r},0 A${r},${r} 0 1 1 ${r},0 A${r},${r} 0 1 1 ${-r},0 Z`;
    case "square":
      return `M${-r},${-r} H${r} V${r} H${-r} Z`;
    case "diamond":
      return `M0,${-r} L${r},0 L0,${r} L${-r},0 Z`;
    case "triangle":
      return `M0,${-r} L${r},${r} L${-r},${r} Z`;
    case "pin": {
      const center = -r * (PIN_HEIGHT - 1);

      return `M0,0 L${-r},${center} A${r},${r} 0 1 1 ${r},${center} Z`;
    }
  }
};

/** Границы формы относительно точки, px. */
export interface MarkerBounds {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export const markerBounds = (
  shape: MarkerShape,
  radius: number,
): MarkerBounds => ({
  left: -radius,
  right: radius,
  top: shape === "pin" ? -radius * PIN_HEIGHT : -radius,
  bottom: shape === "pin" ? 0 : radius,
});

/** Область попадания маркера: круг и сдвиг его центра от точки. */
export interface MarkerTarget {
  radius: number;
  offsetX: number;
  offsetY: number;
}

export const boundsTarget = ({
  left,
  right,
  top,
  bottom,
}: MarkerBounds): MarkerTarget => ({
  radius: Math.max(right - left, bottom - top) / 2,
  offsetX: (left + right) / 2,
  offsetY: (top + bottom) / 2,
});

/** Индекс ближайшего к касанию маркера в пределах `hitSlop`; -1 — мимо. */
export const findMarkerAt = (
  positions: ({ x: number; y: number } | null)[],
  targets: MarkerTarget[],
  x: number,
  y: number,
  hitSlop: number,
): number => {
  "worklet";

  let nearest = -1;
  let nearestDistance = Infinity;

  for (let index = 0; index < positions.length; index++) {
    const position = positions[index];

    if (!position) continue;

    const { radius, offsetX, offsetY } = targets[index];
    const distance = Math.hypot(
      x - position.x - offsetX,
      y - position.y - offsetY,
    );

    if (distance <= radius + hitSlop && distance < nearestDistance) {
      nearest = index;
      nearestDistance = distance;
    }
  }

  return nearest;
};
