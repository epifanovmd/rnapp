import type { FC, ReactElement, ReactNode } from "react";

import type { ChartGestureContextValue } from "./context";
import type { StackMode } from "./data/stack-series";
import type { ChartViewportEvents } from "./events";
import type { ChartYDomainResolver } from "./scale/y-domain";
import type { ChartTheme } from "./theme";
import type { ChartViewport } from "./viewport/useChartViewport";

/** Ось Y: у каждой своя шкала. */
export type ChartYAxisId = "left" | "right";

export interface ChartDatum {
  /** Значение по оси X (доменные координаты, не пиксели). */
  x: number;
  /** Значение по оси Y (доменные координаты, не пиксели); `null` — разрыв: данных нет. */
  y: number | null;
  /** Открытие свечи; тогда `y` — закрытие, а `high` и `low` — тени (`CandleLayer`). */
  open?: number;
  /** Максимум свечи. */
  high?: number;
  /**
   * Нижняя граница диапазона, `y` — верхняя: `AreaLayer` заливает между ними,
   * `BarLayer` рисует столбец от `low` до `y`. У свечи — минимум. Свечи или
   * диапазон серия, определяется по первой точке. В стопке не учитывается.
   */
  low?: number;
  /** Текстовая подпись точки (даты, категории и т.п.) — используется форматтерами осей/тултипа/кроссхейра. */
  label?: string;
  /** Произвольные данные консьюмера, не используются самим движком. */
  meta?: unknown;
}

/** Точка со значением — такие попадают в тултип, подписи и `Chart.onChange`. */
export type ChartPoint = ChartDatum & { y: number };

export interface IChartSeries {
  /** Уникальный id серии (React key, используется `SeriesSelector`). */
  id: string;
  /** Название серии (для легенды/тултипа). */
  label?: string;
  /** Цвет серии — задаётся явно, авто-палитры по индексу нет. */
  color: string;
  /** По какой оси Y рисовать. По умолчанию `"left"`. */
  yAxis?: ChartYAxisId;
  /**
   * Имя стопки: серии с одним именем складываются в порядке массива — и у
   * столбцов, и у линий, и в домене Y (см. `Chart.stackMode`).
   */
  stack?: string;
  data: ChartDatum[];
}

export interface ChartPadding {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface ChartDimensions {
  width: number;
  height: number;
  padding: ChartPadding;
  /** Ширина рабочей области за вычетом отступов (px). */
  plotWidth: number;
  /** Высота рабочей области за вычетом отступов (px). */
  plotHeight: number;
}

/** Область построения (px) — канвас за вычетом отступов. */
export interface ChartPlotRect {
  left: number;
  right: number;
  top: number;
  bottom: number;
  width: number;
  height: number;
}

/** Жесты навигации по окну (`Chart.zoom`). */
export interface ChartZoomOptions {
  /** Прокрутка окна одним пальцем. По умолчанию `true`. */
  pan?: boolean;
  /** Зум двумя пальцами вокруг точки между ними. По умолчанию `true`. */
  pinch?: boolean;
  /** Двойной тап — приблизить в точку; на минимальной ширине — сброс. По умолчанию `true`. */
  doubleTap?: boolean;
  /** Во сколько раз приближает двойной тап. По умолчанию 2. */
  doubleTapFactor?: number;
  /** Инерция прокрутки после отпускания. По умолчанию `true`. */
  inertia?: boolean;
  /** Через сколько мс удержания появляется перекрестие. По умолчанию 250. */
  inspectDelay?: number;
}

/** Шкала Y одной оси. */
export interface ChartYAxisOptions {
  /**
   * `[min, max]` — фиксированный домен; функция-worklet — из экстента видимых
   * точек; без него — авто-домен по видимым точкам этой оси.
   */
  domain?: [number, number] | ChartYDomainResolver;
  /** Включать 0 в авто-домен. */
  beginAtZero?: boolean;
  /** Значения, которые авто-домен всегда включает: пороги, цели. */
  include?: number[];
  /** Округлять края авто-домена до «круглого» шага при таком числе делений; `false` — без округления. */
  nice?: number | false;
  /** Запас по краям авто-домена, в долях от его размаха. */
  paddingRatio?: number;
  /** Перевернуть ось. */
  reverse?: boolean;
  /** Анимировать смену домена. */
  animate?: boolean;
}

/** Правая ось Y. */
export interface ChartRightAxisOptions extends ChartYAxisOptions {
  /**
   * Делить ось на столько же интервалов, сколько левую: линии одной сетки
   * подписаны с обеих сторон. Работает, пока у обеих осей авто-домен с
   * округлением. По умолчанию `true`.
   */
  alignTicks?: boolean;
}

/** Слой-компонент, рендерящийся внутри `<Chart>` (как `children`) или в `overlay`. */
export type ChartLayerComponent<P = any> = FC<P>;

/** Пиксельная точка (после применения `xScale`/`yScale`). */
export interface PixelPoint {
  x: number;
  y: number;
}

/** Активная (ближайшая к касанию) точка одной серии — см. `Chart.onChange`. */
export interface ActivePoint {
  series: IChartSeries;
  /** Ближайшая точка данных; разрывы сюда не попадают. */
  datum: ChartPoint;
}

export interface ChartProps extends ChartViewportEvents {
  /** Серии данных для отрисовки; также определяют авто-домены x/y, если `xDomain`/`yDomain` не заданы. */
  series: IChartSeries[];
  /** Фиксированная ширина (px); без неё ширина измеряется через `onLayout` (растягивается на родителя). */
  width?: number;
  /** Высота графика (px). По умолчанию 220. */
  height?: number;
  /** Отступы вокруг рабочей зоны. Мёржится с дефолтом. */
  padding?: Partial<ChartPadding>;
  /** Фиксированный домен оси X `[min, max]`; без него вычисляется из данных `series`. */
  xDomain?: [number, number];
  /**
   * Домен оси Y: `[min, max]` — фиксированный; функция-worklet — из экстента
   * видимых точек; без него — авто-домен по видимым точкам (`beginAtZero`,
   * `yPaddingRatio`, `yNice`).
   */
  yDomain?: [number, number] | ChartYDomainResolver;
  /** Выделенная серия: остальные приглушаются. */
  activeSeriesId?: string;
  /** Непрозрачность остальных серий, 0–1. По умолчанию 0.2. */
  dimmedOpacity?: number;
  /**
   * Правки оформления для всех слоёв; основа — тема приложения. Пропсы слоя
   * важнее. Мемоизированный.
   */
  theme?: Partial<ChartTheme>;
  /** Как складывать серии со `stack`: значения или проценты от суммы. По умолчанию `"normal"`. */
  stackMode?: StackMode;
  /** Отступ в полшага точек по краям X — крайние столбцы не обрезаются. */
  xBandInset?: boolean;
  /** Включать 0 в авто-домен Y. */
  beginAtZero?: boolean;
  /** Значения, которые авто-домен Y всегда включает: пороги, цели. */
  yInclude?: number[];
  /** Округлять края авто-домена Y до «круглого» шага при таком числе делений; `false` — без округления. По умолчанию 5. */
  yNice?: number | false;
  /** Анимировать смену домена Y (окно, live-данные). По умолчанию `true`. */
  animateYDomain?: boolean;
  /**
   * Вторая ось Y — для серий с `yAxis: "right"`. Незаданные настройки, кроме
   * домена, — как у левой.
   */
  rightAxis?: ChartRightAxisOptions;
  /**
   * Окно просмотра по X (`useChartViewport`): программная смена, пресеты,
   * навигатор, синхронизация графиков. Без него — внутреннее окно на все данные.
   */
  viewport?: ChartViewport;
  /**
   * Жесты навигации: прокрутка, зум двумя пальцами, двойной тап. Перекрестие
   * и тултип при этом — по долгому нажатию. По умолчанию выключены.
   */
  zoom?: boolean | ChartZoomOptions;
  /** Доп. запас по краям авто-домена X, в долях от его размаха. */
  xPaddingRatio?: number;
  /** Доп. запас по краям авто-домена Y, в долях от его размаха. */
  yPaddingRatio?: number;
  /** Зеркалит график по горизонтали. */
  xReverse?: boolean;
  /** Зеркалит график по вертикали. */
  yReverse?: boolean;
  /**
   * Идёт загрузка. Без данных — заглушка вместо графика; с данными график
   * остаётся на месте, приглушённый.
   */
  loading?: boolean;
  /** Своя заглушка загрузки (компоненты React Native). */
  renderLoading?: () => ReactElement | null;
  /** Свой вид пустого графика (компоненты React Native). */
  renderEmpty?: () => ReactElement | null;
  /** Текст пустого графика. По умолчанию «Нет данных». */
  emptyText?: string;
  /**
   * Доступен программам чтения с экрана. `false` — для графика, чей смысл уже
   * есть в тексте рядом. По умолчанию `true`.
   */
  accessible?: boolean;
  /** Название графика для программ чтения с экрана. По умолчанию «График». */
  accessibilityLabel?: string;
  /**
   * Что прочитать: точки под курсором или `null`, пока точка не выбрана. По
   * умолчанию — значения серий.
   */
  getAccessibilityValue?: (points: ActivePoint[] | null) => string;
  /** Включает жест pan (кроссхейр, тултип, события нажатия). `false` — статичный/read-only график. */
  interactive?: boolean;
  /** Минимальное смещение (px) для активации pan. */
  panActivationDistance?: number;
  /** Диапазон (px) активации pan по X; по умолчанию `[-8, 8]`. */
  panActiveOffsetX?: number | [number, number];
  /** Диапазон (px) сброса pan в пользу родительского скролла; по умолчанию `[-8, 8]`. */
  panFailOffsetY?: number | [number, number];
  /**
   * Режим двух пальцев: второй палец получает свою активную точку (`activeIndices2`) —
   * второй кроссхейр, диапазон `RangeLayer`, данные обеих точек в `TooltipLayer` и
   * `onChange(primary, secondary)`. По умолчанию `false` — учитывается только первый палец.
   */
  twoFingerEnabled?: boolean;
  /**
   * Нажатие по области графика: ближайшие по X точки серий. С двойным тапом
   * (`zoom`) приходит после его ожидания.
   */
  onPointPress?: (points: ActivePoint[]) => void;
  /** Срабатывает при начале/окончании (первого) касания. */
  onActiveChange?: (active: boolean) => void;
  /** Вызывается при смене активных точек; первый аргумент — первое касание, второй — второе. */
  onChange?: (
    primary: ActivePoint[] | null,
    secondary: ActivePoint[] | null,
  ) => void;
  /** Слои графика (Grid, Line, Area, Axis и т.д.). */
  children?: ReactNode;
  /**
   * Компоненты React Native поверх холста — например `TooltipOverlay`. Внутри
   * доступны контексты графика (`useChartGeometry` и другие).
   */
  overlay?: ReactNode;
}

/** Пропсы `<ChartProvider>`. */
export interface ChartProviderProps {
  series: IChartSeries[];
  dimensions: ChartDimensions;
  interaction: ChartGestureContextValue;
  viewport: ChartViewport;
  xDomain?: [number, number];
  /** Обе оси Y с подставленными умолчаниями. */
  yAxes: { left: ChartYAxisOptions; right: ChartRightAxisOptions };
  activeSeriesId?: string;
  dimmedOpacity?: number;
  stackMode?: StackMode;
  xBandInset?: boolean;
  xPaddingRatio?: number;
  xReverse?: boolean;
  onChange?: (
    primary: ActivePoint[] | null,
    secondary: ActivePoint[] | null,
  ) => void;
}
