import type { ReactElement } from "react";

import type { ChartYAxisId } from "../../core/types";
import type { MarkerShape } from "./marker-geometry";

export type { MarkerShape } from "./marker-geometry";

export type MarkerAnchor =
  /** Ближайшая точка указанной серии в домен-координате x. */
  | { kind: "series"; seriesId: string; x: number }
  /** Произвольная точка в доменных координатах; `yAxis` — по какой оси Y (по умолчанию левой). */
  | { kind: "domain"; x: number; y: number; yAxis?: ChartYAxisId }
  /** Точка в пиксельных координатах канваса напрямую, без участия шкал. */
  | { kind: "pixel"; x: number; y: number };

export interface ChartMarker {
  /** Уникальный id маркера (используется как React key и передаётся в `onMarkerPress`). */
  id: string;
  anchor: MarkerAnchor;
  /** Цвет маркера — задаётся явно, авто-палитры по индексу нет. */
  color: string;
  /** По умолчанию `"circle"`. */
  shape?: MarkerShape;
  /**
   * Своя форма строкой SVG-пути вместо `shape`: px, ноль — точка маркера.
   * `radius` её не масштабирует.
   */
  path?: string;
  /** Свой радиус маркера (по умолчанию — `defaultRadius` слоя). */
  radius?: number;
  style?: "fill" | "stroke";
  /** Толщина обводки (px), учитывается при `style="stroke"`. */
  strokeWidth?: number;
  /** Обводка поверх заливки — отделяет маркер от линии. */
  borderColor?: string;
  /** px. По умолчанию 2. */
  borderWidth?: number;
  /** Подпись у маркера. */
  label?: string;
  /** По умолчанию `"top"`. */
  labelPosition?: "top" | "bottom";
  /** По умолчанию — `labelColor` слоя. */
  labelColor?: string;
}

export interface MarkerRenderInfo {
  marker: ChartMarker;
  /** Выбран: `marker.id === activeId`. */
  isActive: boolean;
  /** Радиус маркера с учётом `defaultRadius`. */
  radius: number;
}

/**
 * Содержимое маркера на Skia: рисуется вокруг нуля. `null` — обычный вид.
 * Подпись `label` при своём содержимом не рисуется.
 */
export type MarkerRenderer = (info: MarkerRenderInfo) => ReactElement | null;

export interface MarkerLayerProps {
  /** Скрывает весь слой без размонтирования. */
  visible?: boolean;
  /** Статичные (не следующие за пальцем) аннотации-маркеры. */
  markers: ChartMarker[];
  /** Радиус маркера, если он не задан в самом `ChartMarker.radius`. */
  defaultRadius?: number;
  /**
   * Своё содержимое маркеров; место, скрытие за краем окна, увеличение
   * выбранного и нажатие (в пределах `radius`) — за слоем. Мемоизированная.
   */
  renderMarker?: MarkerRenderer;
  /** Нажатие по маркеру. С зумом приходит после ожидания двойного тапа. */
  onMarkerPress?: (marker: ChartMarker) => void;
  /** Запас области нажатия вокруг маркера, px. По умолчанию 12. */
  hitSlop?: number;
  /** Выбранный маркер — увеличен. */
  activeId?: string;
  /** Во сколько раз увеличен выбранный. По умолчанию 1.5. */
  activeScale?: number;
  labelColor?: string;
  labelFontSize?: number;
  /** Передаётся в matchFont. */
  labelFontFamily?: string;
}
