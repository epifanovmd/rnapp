---
module: entities/user
summary: Текущий пользователь — профиль, роли и права, приватность, сессии и realtime-синхронизация по сокету.
---

# user

Данные авторизованного пользователя и его сессий. Вход, 2FA и токены — в
[entities/auth](../auth/README.md).

## Public API

| Экспорт                                                                     | Что                                                                                    |
| --------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `IUserStore`                                                                | профиль, роли, права (`can`/`scope`/`canOn`/`hasRole`), приватность, операции аккаунта |
| `ISessionStore`                                                             | список сессий (`CollectionHolder`), завершение одной / остальных                       |
| `IUserRealtime`                                                             | `SupportInitialize`: сокет-события пользователя на время сессии                        |
| `Permission`, `AccessScope`, `ALL_PERMISSIONS`                              | право-строка, область `all`/`own`, полный доступ `*`                                   |
| `UserModel`, `ProfileModel`, `PublicUserModel`, `RoleModel`, `SessionModel` | view-модели DTO                                                                        |
| `userModule`                                                                | DI: сокет-сервис, сторы, realtime                                                      |

## Устройство

- `model/account.ts` — свои типы (`IAccount`, `IProfile`, `IPrivacySettings`) и контракт
  `IAccountApi`; `api/main-account.ts` — адаптер main, проверяет поля прав в `getMyUser`.
  Сессии устройства — `IDeviceSession` и `ISessionsApi` (`model/session-types.ts`).
- `model/store.ts` — `UserStore` на `EntityHolder` (`getMyUser`) и отдельном `privacyHolder`.
  `load()` при уже загруженных данных обновляет тихо. Мутации (`updateProfile`, `setUsername`,
  `confirmEmailChange`, `verifyEmail`, `updatePrivacy`) кладут ответ в холдер; ошибку
  показывает потребитель. `deleteMyAccount` при успехе делает `reset()`, выход — за вызывающим.
- `roles`, `directPermissions`, `permissions` сравниваются по содержимому (`computed.struct`):
  перечитанный пользователь с теми же правами не будит экраны.
- `lib/permissions.ts`: `домен:действие`, wildcard `домен:*`, `*`; роль `admin` — полный доступ.
  Право `x:delete` покрывает `x:delete:own`. `scope(право)` → `all | own | null`,
  `canOn(право, owners)` — `all` или `own` и пользователь среди `owners`.
- `model/session-store.ts` — `handleSessionTerminated`: убирает сессию; если это текущая
  (`IAuthSessionGuard.isCurrentSession`) или `"all"` (аккаунт удалён) — `guard.signOut()`.
- `api/user-socket.ts` — `UserSocketService.subscribe(handlers)`: события `profile:*`, `user:*`,
  `session:*`; `profile:subscribe` с подтверждением на каждом подключении (без ответа — до 3
  попыток по 2 с: сервер слушает событие не сразу после подключения); `onResync` — после
  подтверждения (в том числе первого подключения после подписки: события до него не
  доставлены).
- `model/realtime.ts` — мост событий в сторы: `user:privileges-changed`, свой
  `profile:updated` и переподключение → `refresh()` (после разрыва — также уже открытые
  приватность и сессии); username/email/приватность — точечный
  patch; `session:new`/`terminated` → `ISessionStore`.
- Команды `UserStore` идут через общий `MutationHolder`; после `reset()` их итог — отмена, данные
  нового пользователя не трогаются. Запись из события или ответа отменяет идущее чтение.
- `SessionStore.terminateMutation` — `KeyedMutationHolder` по id сессии: строки завершаются
  независимо.
- Тесты — `lib/__tests__/permissions.test.ts`, `model/__tests__/*`.

## Зависимости

- `@shared/api` (`IMainApi`) — только в адаптере и `user.module.ts`;
  `@shared/lib/{holders,models,socket,contracts,di,http}`.
- Используется: `app` (DI, `AppDataStore`), `widgets/app-menu`, `features/account-security`,
  `biometric`, `edit-profile`, `profile-settings`, `pages/stack/{profile,security,files}`.

## Gotcha

- `IAuthStore` не импортируется: выход при завершении сессии — через контракт
  `IAuthSessionGuard` из `@shared/lib/contracts`, реализованный в `entities/auth`.
- `profile:updated` несёт публичный профиль (`avatarUrl`, не `avatar`) — свой профиль
  перечитывается целиком, а не патчится.
- Смена прав не разлогинивает: сокет-событие вызывает `refresh()`, права пересчитываются.
- Права — строки из ответа сервера, перечня известных прав в спеке нет.
