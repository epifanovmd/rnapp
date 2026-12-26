---
module: shared/lib/navigation
summary: Типизированная навигация поверх React Navigation — общий ref контейнера, INavigationService вне React, хуки экранов, готовность экрана после анимации перехода.
---

# navigation

Навигационная инфраструктура без знания конкретных экранов: типы маршрутов выводятся
из static-конфига корневого навигатора в `app`.

## Public API

| Группа     | Экспорт                                                                                                                                                                                           |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| типы       | `RootParamList`, `RouteName`, `NavigateArgs`, `ScreenProps<Params>`, `NavigationPathEntry`                                                                                                        |
| ref        | `navigationRef` — единственный ref контейнера                                                                                                                                                     |
| сервис     | `INavigationService` (`navigate`, `push`, `replace`, `goBack`, `resetTo`, `currentRouteName`, `activePath`, `subscribe`), `navigationModule`                                                      |
| хуки       | `useNavigation`, `useRoute<Name>()`, `useLeaveConfirmation({ when, dialog?, onConfirm? })`                                                                                                        |
| готовность | `useScreenReady`, `screenReadiness` (`isReady`, `whenReady`, `whenRouteReady`, `onRouteReady`…), `createScreenReadiness`, `screenTransitionListeners`, `createTransitionTracker`, `findRoutePath` |
| переходы   | `STACK_TRANSITIONS` (`slide`, `depth`, `rise`, `zoom`, `fadeShift`), `TStackTransition`, `isStackTransition`                                                                                      |

## Устройство

- `RootParamList` наполняется в `app/App.navigator.tsx` через declaration merging
  (`ReactNavigation.RootParamList`); параметры экрана объявляются рядом со страницей:
  `type Props = ScreenProps<{ id: string }>`.
- `navigationRef` передаётся в `NavigationContainer` и используется `NavigationService`.
  `app` вызывает `navigationService.subscribe()` — сервис держит `currentRouteName` и
  `activePath` в MobX (`observable.ref`).
- Методы сервиса — no-op, пока контейнер не готов (`isReady`); `goBack` — только при
  `canGoBack`.
- Готовность экрана (`screen-ready/`): экран активен на каждом уровне дерева и анимация
  открытия ближайшего экрана стека завершилась. Анимации запоминает трекер, которого
  питает `screenTransitionListeners` — подключён как `screenListeners` в
  `app/App.screens.ts`.
- `useScreenReady` — до готовности экран рисует скелетон, тяжёлый контент монтируется
  после перехода; по умолчанию `once: true`.
- `stack-transitions/` — анимации экранов: `transitions/<имя>.ts` по файлу на анимацию, общие
  `transition-spec.ts` (тайминг) и `interpolation.ts`. Новая анимация — файл там же, имя в
  `TStackTransition` и запись в `STACK_TRANSITIONS`.
- `STACK_TRANSITIONS` — готовые `StackNavigationOptions`: интерполятор, направление жеста,
  тайминг. Открытие — кривая 380 мс с медленным стартом (монтаж экрана не виден рывком),
  закрытие — пружина: она продолжает скорость свайпа. Анимацию пары задаёт верхний экран.

## Зависимости

- `@react-navigation/native`, `@react-navigation/stack`, `mobx`, `@shared/lib/di`, `@shared/lib/hooks`.
- Потребители: `app` (контейнер, экраны, модуль), `pages/stack`, `pages/tabs`,
  `widgets/app-menu`, `features/edit-profile`, `shared/ui`.

## Gotcha

- Вложенный экран (вкладка внутри экрана стека) может смонтироваться позже
  `transitionEnd` — поэтому трекер помнит завершённые анимации, а не ждёт событие.
- Стек без `screenTransitionListeners` событий не шлёт: готовность наступит только по
  страховочному `timeout` (по умолчанию 1000 мс).
- Экрана нет в дереве — `whenReady(routeKey)` готов сразу, а `isRouteReady(name)` — нет.
- На время любой анимации JS-стек прикрепляет все экраны под верхним, не только соседний:
  то, что рисует в каждом кадре на закрытом экране, тормозит и чужие переходы.
- `useLeaveConfirmation.when` может быть функцией — она читается в момент ухода
  (удобно для MobX-флагов без ре-рендера).
