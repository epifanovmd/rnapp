---
module: widgets/app-shell
summary: Нижний таб-бар приложения — компонент для навигатора, контекст панели, скрытие при скролле и высота для отступов.
---

# app-shell

Таб-бар навигатора на `TabBar` кита и слой управления им: панель прячется при скролле экрана,
экраны получают её высоту для нижнего отступа контента.

## Public API

| Экспорт                             | Что                                                                    |
| ----------------------------------- | ---------------------------------------------------------------------- |
| `AppTabBar`, `IAppTabBarProps`      | `tabBar` для bottom-tabs; `hideMode` + пропсы вида `ITabBarAppearance` |
| `TabBarProvider`, `useTabBar`       | контекст панели (`createBarContext`); хук без провайдера кидает ошибку |
| `useTabBarHeight`                   | измеренная высота панели — нижний отступ контента                      |
| `useTabBarScrollSync`               | поведение «спрятать/показать» по `IScrollValues` экрана                |
| `useTabBarStyle`, `TTabBarHideMode` | анимированный стиль скрытия: `slide` / `shrink` / `none`               |

## Устройство

- `AppTabBar` — только разметка и связывание хуков из `model/`. Состояние панели — `IBar`
  из `@shared/lib/bars` (offset, height, show/hide), контекст — `model/tab-bar-context`.
- `useTabBarItems` — вкладки из опций экранов (`toTabBarItem`: `title`/`tabBarLabel`,
  `tabBarIcon`, `tabBarBadge`), стабильны по содержимому: переключение перерисовывает только
  прежнюю и новую вкладку.
- `useTabBarEvents` — `tabPress` с `canPreventDefault`, `tabLongPress`.
- `useTabBarLayout` — высота в `onLayout`; у плавающего варианта (`variant` по умолчанию
  `floating`) к ней добавляется нижний safe area.
- `useShowTabBarOnChange` — смена вкладки показывает панель.
- `useTabBarScrollSync` — решение по тику принимает `resolveScrollToggle`: у края списка
  (`resolveScrollEdge`) — сразу show/hide; иначе `accumulateToggle` копит дельту в одну сторону
  до 12 px и сбрасывает накопление после команды. Накопление сбрасывается и при показе панели,
  и на фокусе и уходе с экрана.
- `useTabBarStyle` / `tabBarHideStyle`: `shrink` — масштаб до 0.7 и сдвиг вниз по `barProgress`;
  `slide` — `translateY: offset`.

## Зависимости

- `@shared/lib/bars`, `@shared/lib/scroll` (тип), `@shared/ui` (`TabBar`), Reanimated,
  `@react-navigation/bottom-tabs`.
- Используется: `app` (`AppTabBar`, `TabBarProvider` в `MainTabsLayout`), `pages/tabs/*`
  (`useTabBarHeight`, `useTabBarScrollSync`).

## Gotcha

- Фон панели на Android — сплошной (умолчание `TabBar`): `BlurView` там на каждом кадре
  перерисовывает процессором всё окно — и при скролле вкладок, и при переходах стека.
- `useTabBarScrollSync` захватывает shared values по одному: захват объекта телеметрии целиком
  клонировал бы его на UI-поток.
- Без сброса накопления после команды каждый следующий кадр скролла повторял бы hide/show и
  перезапускал анимацию (покрыто `model/__tests__/tab-bar-toggle.test.ts`).
- Фокус в `useTabBarScrollSync` — слушателем (`useFocusEffect`), не `useIsFocused`: тот
  перерисовывал бы весь экран на каждом переходе.
