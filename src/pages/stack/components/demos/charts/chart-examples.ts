import type { FC } from "react";

import { BarsDemo } from "./BarsDemo";
import { BigDataDemo } from "./BigDataDemo";
import { CandlesDemo } from "./CandlesDemo";
import { CustomMarkersDemo } from "./CustomMarkersDemo";
import { DualAxisDemo } from "./DualAxisDemo";
import { GapsDemo } from "./GapsDemo";
import { HistoryDemo } from "./HistoryDemo";
import { LegendDemo } from "./LegendDemo";
import { LineStylesDemo } from "./LineStylesDemo";
import { LivePriceDemo } from "./LivePriceDemo";
import { MarkersDemo } from "./MarkersDemo";
import { ProfitBarsDemo } from "./ProfitBarsDemo";
import { RangeAreaDemo } from "./RangeAreaDemo";
import { ReferenceDemo } from "./ReferenceDemo";
import { RevenueDemo } from "./RevenueDemo";
import { StackedAreaDemo } from "./StackedAreaDemo";
import { StatesDemo } from "./StatesDemo";
import { SyncedChartsDemo } from "./SyncedChartsDemo";
import { ThemeDemo } from "./ThemeDemo";
import { TooltipsDemo } from "./TooltipsDemo";

export interface IChartExample {
  title: string;
  description: string;
  Example: FC;
  /** Заголовок группы — у первой карточки в ней. */
  group?: string;
}

/** Примеры витрины графиков по порядку. */
export const CHART_EXAMPLES: IChartExample[] = [
  {
    group: "Линии и области",
    title: "Live — Price ticker",
    description:
      "Окно у правого края едет за новыми точками. Тяните — прокрутка в историю, два пальца — зум, удержание — тултип.",
    Example: LivePriceDemo,
  },
  {
    title: "Вид линии",
    description:
      "Форма, кружки на точках (исчезают, когда тесно), выделение серии, перекрестие под пальцем.",
    Example: LineStylesDemo,
  },
  {
    title: "Разрывы в данных",
    description:
      "Точка с y: null — разрыв. Через него можно провести пунктир или саму линию; одиночный замер виден точкой.",
    Example: GapsDemo,
  },
  {
    title: "Области стопкой",
    description: "Вклад каналов в сумму; «Доли» — проценты от неё.",
    Example: StackedAreaDemo,
  },
  {
    title: "Диапазон",
    description:
      "Область между low и y: минимум и максимум за сутки, средняя — линией.",
    Example: RangeAreaDemo,
  },
  {
    group: "Столбцы и свечи",
    title: "Столбцы",
    description:
      "Серии рядом, стопкой или долями. Отдалите: соседние столбцы сливаются, а не превращаются в кашу.",
    Example: BarsDemo,
  },
  {
    title: "Столбцы со знаком",
    description: "Свой цвет для убытков, подписи значений, градиент.",
    Example: ProfitBarsDemo,
  },
  {
    title: "Японские свечи",
    description:
      "Объёмы — столбцами по правой оси. Отдалите: свечи сливаются в старший таймфрейм.",
    Example: CandlesDemo,
  },
  {
    group: "Оси и пометки",
    title: "Две оси Y",
    description:
      'Серия с yAxis: "right" рисуется по своей шкале: у каждой оси свой домен и формат, а линии сетки — общие.',
    Example: DualAxisDemo,
  },
  {
    title: "Пороги и зоны",
    description:
      "Линии и зоны по любой оси. Лимит виден всегда: он включён в домен через yInclude.",
    Example: ReferenceDemo,
  },
  {
    title: "Маркеры",
    description: "Формы, подписи и нажатие: выбранный увеличивается.",
    Example: MarkersDemo,
  },
  {
    title: "Свои маркеры",
    description:
      "Звезда — SVG-путём (path), числа — своим содержимым на Skia (renderMarker).",
    Example: CustomMarkersDemo,
  },
  {
    title: "Тема",
    description:
      "Цвета и шрифт всех слоёв — из темы приложения; «Своя тема» — одним пропом. Лишние подписи оси пропускаются.",
    Example: ThemeDemo,
  },
  {
    group: "Взаимодействие",
    title: "Full-featured — Выручка и расходы",
    description:
      "Таймфреймы, прокрутка с инерцией, зум двумя пальцами, двойной тап, навигатор. Удержание — перекрестие; удержание двумя пальцами — диапазон.",
    Example: RevenueDemo,
  },
  {
    title: "Тултипы",
    description:
      "Заголовок, рамка, сортировка строк. «Из кита» — обычные компоненты поверх холста.",
    Example: TooltipsDemo,
  },
  {
    title: "Легенда — включение серий",
    description:
      "Нажатие по пункту скрывает серию; последнюю видимую выключить нельзя.",
    Example: LegendDemo,
  },
  {
    title: "События и история",
    description:
      "У левого края догружается прошлый месяц — место на графике не прыгает. Нажатие, прокрутка и зум — в подписи.",
    Example: HistoryDemo,
  },
  {
    title: "Синхронный зум",
    description: "Два графика на одном окне просмотра.",
    Example: SyncedChartsDemo,
  },
  {
    group: "Состояния и нагрузка",
    title: "Состояния",
    description:
      "Первая загрузка — заглушка, обновление — приглушённый график, без данных — текст или своё содержимое.",
    Example: StatesDemo,
  },
  {
    title: "Большие данные",
    description:
      "До миллиона точек: на кадр рисуется не больше точек, чем пикселей. Время построения и частота кадров — под графиком.",
    Example: BigDataDemo,
  },
];
