import { Container, Content, ScrollView, Text } from "@shared/ui";
import React, { FC } from "react";

import { BarsDemo } from "./BarsDemo";
import { BigDataDemo } from "./BigDataDemo";
import { CandlesDemo } from "./CandlesDemo";
import { ChartCard } from "./ChartCard";
import { CustomMarkersDemo } from "./CustomMarkersDemo";
import { DualAxisDemo } from "./DualAxisDemo";
import { GapsDemo } from "./GapsDemo";
import { HistoryDemo } from "./HistoryDemo";
import { LegendDemo } from "./LegendDemo";
import { LivePriceDemo } from "./LivePriceDemo";
import { MarkersDemo } from "./MarkersDemo";
import { ProfitBarsDemo } from "./ProfitBarsDemo";
import { RangeAreaDemo } from "./RangeAreaDemo";
import { ReferenceDemo } from "./ReferenceDemo";
import { RevenueDemo } from "./RevenueDemo";
import { StackedAreaDemo } from "./StackedAreaDemo";
import { StatesDemo } from "./StatesDemo";
import { SyncedChartsDemo } from "./SyncedChartsDemo";
import { TooltipsDemo } from "./TooltipsDemo";

/** Витрина графиков кита. */
export const ChartsDemo: FC = () => {
  return (
    <Container edges={[]}>
      <ScrollView>
        <Content>
          <Text textStyle={"Title_L"} mb={4}>
            Charts
          </Text>
          <Text textStyle={"Body_S2"} color={"textSecondary"} mb={16}>
            Standard chart types and features built on the Skia + Reanimated
            charting core (`@shared/ui/chart`).
          </Text>

          <ChartCard
            title={"Live — Price ticker"}
            description={
              "Окно у правого края едет за новыми точками. Тяните — прокрутка в историю, два пальца — зум, удержание — тултип."
            }
          >
            <LivePriceDemo />
          </ChartCard>

          <ChartCard
            title={"Разрывы в данных"}
            description={
              "Точка с y: null — разрыв. Через него можно провести пунктир или саму линию; одиночный замер виден точкой."
            }
          >
            <GapsDemo />
          </ChartCard>

          <ChartCard
            title={"Две оси Y"}
            description={
              'Серия с yAxis: "right" рисуется по своей шкале: у каждой оси свой домен и формат, а линии сетки — общие.'
            }
          >
            <DualAxisDemo />
          </ChartCard>

          <ChartCard
            title={"Пороги и зоны"}
            description={
              "Линии и зоны по любой оси. Лимит виден всегда: он включён в домен через yInclude."
            }
          >
            <ReferenceDemo />
          </ChartCard>

          <ChartCard
            title={"Маркеры"}
            description={"Формы, подписи и нажатие: выбранный увеличивается."}
          >
            <MarkersDemo />
          </ChartCard>

          <ChartCard
            title={"Свои маркеры"}
            description={
              "Звезда — SVG-путём (path), числа — своим содержимым на Skia (renderMarker)."
            }
          >
            <CustomMarkersDemo />
          </ChartCard>

          <ChartCard
            title={"Столбцы"}
            description={
              "Серии рядом, стопкой или долями. Отдалите: соседние столбцы сливаются, а не превращаются в кашу."
            }
          >
            <BarsDemo />
          </ChartCard>

          <ChartCard
            title={"Столбцы со знаком"}
            description={"Свой цвет для убытков, подписи значений, градиент."}
          >
            <ProfitBarsDemo />
          </ChartCard>

          <ChartCard
            title={"Японские свечи"}
            description={
              "Объёмы — столбцами по правой оси. Отдалите: свечи сливаются в старший таймфрейм."
            }
          >
            <CandlesDemo />
          </ChartCard>

          <ChartCard
            title={"Области стопкой"}
            description={"Вклад каналов в сумму; «Доли» — проценты от неё."}
          >
            <StackedAreaDemo />
          </ChartCard>

          <ChartCard
            title={"Диапазон"}
            description={
              "Область между low и y: минимум и максимум за сутки, средняя — линией."
            }
          >
            <RangeAreaDemo />
          </ChartCard>

          <ChartCard
            title={"Состояния"}
            description={
              "Первая загрузка — заглушка, обновление — приглушённый график, без данных — текст или своё содержимое."
            }
          >
            <StatesDemo />
          </ChartCard>

          <ChartCard
            title={"Тултипы"}
            description={
              "Заголовок, рамка, сортировка строк. «Из кита» — обычные компоненты поверх холста."
            }
          >
            <TooltipsDemo />
          </ChartCard>

          <ChartCard
            title={"События и история"}
            description={
              "У левого края догружается прошлый месяц — место на графике не прыгает. Нажатие, прокрутка и зум — в подписи."
            }
          >
            <HistoryDemo />
          </ChartCard>

          <ChartCard
            title={"Легенда — включение серий"}
            description={
              "Нажатие по пункту скрывает серию; последнюю видимую выключить нельзя."
            }
          >
            <LegendDemo />
          </ChartCard>

          <ChartCard
            title={"Full-featured — Выручка и расходы"}
            description={
              "Таймфреймы, прокрутка с инерцией, зум двумя пальцами, двойной тап, навигатор. Удержание — перекрестие; удержание двумя пальцами — диапазон."
            }
          >
            <RevenueDemo />
          </ChartCard>

          <ChartCard
            title={"Синхронный зум"}
            description={"Два графика на одном окне просмотра."}
          >
            <SyncedChartsDemo />
          </ChartCard>

          <ChartCard
            title={"100 000 точек"}
            description={
              "Уровень детализации по окну: на кадр — не больше точек, чем пикселей."
            }
          >
            <BigDataDemo />
          </ChartCard>
        </Content>
      </ScrollView>
    </Container>
  );
};
