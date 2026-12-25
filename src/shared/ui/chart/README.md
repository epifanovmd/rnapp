---
module: shared/ui/chart
summary: Графики на Skia и Reanimated — серии до миллиона точек, зум, перекрестие, оси, навигатор.
---

# chart

Линейные графики и области на Skia: прокрутка, зум, перекрестие и live-данные идут
на UI-потоке, без React-рендера на кадр.

## Public API

| Экспорт                                                                          | Что                                                 |
| -------------------------------------------------------------------------------- | --------------------------------------------------- |
| `Chart`                                                                          | канвас, жесты, окно; слои — `children`              |
| `useChartViewport`                                                               | окно по X: общий для графика, пресетов и навигатора |
| `LineLayer`, `AreaLayer`                                                         | серии: `curve`, тренд, точка на конце               |
| `GridLayer`, `AxisLayerX`, `AxisLayerY`                                          | сетка и оси                                         |
| `CrosshairLayer`, `TooltipLayer`, `RangeLayer`                                   | активная точка и диапазон двух пальцев              |
| `CurrentValueLineLayer`, `MarkerLayer`                                           | текущее значение, маркеры                           |
| `ChartNavigator`, `ChartRangePresets`, `ChartLegend`                             | навигатор, пресеты окна, легенда                    |
| `useChartSeries`, `useChartGeometry`, `useChartGesture`, `useChartActiveIndices` | контексты для своего слоя                           |

## Устройство

Поток данных: `series` → `core/data` (колонки `Float64Array` и уровни детализации, один
раз на смену `data`) → `seriesShared` на UI-потоке → `useVisibleSlices` (уровень и срез
под окно, экстент Y) → шкалы → слои.

- `core/lod` — min-max пирамида: на серию рисуется не больше точек, чем пикселей.
- `core/path` — путь серии. `resolvePathChunk` берёт участок с запасом вокруг окна,
  `buildChunkPath` строит его в долях рамки, `projectLine`/`projectArea` переносят на
  экран матрицей. Пока окно внутри участка, кадр не обходит точки.
- `core/viewport`, `core/interaction` — окно и жесты.
- `useIndicesEffect` — JS-колбэк на смену активной точки: форматтеры работают в JS, а
  тексты перекрестия и тултипа уходят в shared value.
- Подписи оси — один узел `Glyphs` (`AxisLabelsNode`), а не узел на деление.

## Зависимости

`@shopify/react-native-skia`, `react-native-reanimated`, `react-native-worklets`,
`react-native-gesture-handler`; из кита — `chip`, `flex-view`, `text`.

## Gotcha

- **Не передавать в worklet массив объектов-точек.** Reanimated сериализует его
  поэлементно: 100 000 точек — около секунды блокировки JS. В worklet-ах — `seriesShared`.
- **Не менять React-состояние на скрабе внутри `Canvas`.** Любой коммит заставляет Skia
  перезаписать холст целиком; изменчивое — через shared value.
- `data` отсортирован по X и не мутируется: колонки кэшируются по ссылке на массив,
  новые точки — новый массив.
- Derived-значение, которое часто не меняется, возвращает примитив или ту же ссылку —
  иначе будит всё, что от него зависит (`encodePathChunk`, `inactive`, `HIDDEN_POINT`).
- В dev-сборке live-обновление больших серий медленнее в десятки раз: React сравнивает
  пропсы поэлементно для DevTools. Производительность мерить в прод-режиме JS.
