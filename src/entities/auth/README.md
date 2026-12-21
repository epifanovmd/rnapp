---
module: entities/auth
summary: Аутентификация — статус входа, вход/регистрация/2FA/restore/выход, guard текущей сессии и общие валидации логина и пароля.
---

# auth

Только домен аутентификации. Токены и их обновление — инфраструктура бэкенда (`IMainSession` в
`@shared/api`), профиль и права — [entities/user](../user/README.md).

## Public API

| Экспорт                                 | Что                                                                          |
| --------------------------------------- | ---------------------------------------------------------------------------- |
| `IAuthStore`, `AuthStatus`              | стор аутентификации; статус Idle / Loading / Authenticated / Unauthenticated |
| `loginValidation`, `passwordValidation` | общие zod-правила форм: email или телефон; пароль от 6 символов              |
| `authModule`                            | DI: `IAuthSessionGuard` и `IAuthStore`                                       |

## Устройство

```
model/store.ts        AuthStore: статус, 2FA, вызовы auth-эндпоинтов
model/types.ts        AuthStatus, IAuthStore, IAuthApi, IAuthSession, типы входа
model/validation.ts   loginValidation, passwordValidation
api/main-auth.ts      адаптер main → IAuthApi: проверка ответа входа, выход с токеном
api/session-guard.ts  AuthSessionGuard — реализация IAuthSessionGuard (@shared/lib/contracts)
```

- Стор работает через `IAuthApi` и `IAuthSession`, без DTO бэкенда. Адаптер `api/main-auth.ts`
  проверяет ответы входа, регистрации и 2FA (`mainTokensSchema`) и отключает для них тосты.

- `signIn`/`verify2FA`/`signUp` возвращают `ApiError | null` — ошибку показывает вызывающий
  (`notifyApiError`). Ответ `require2FA === true` → `twoFactorToken`/`twoFactorHint`, статус
  `Unauthenticated`, `isTwoFactorRequired`.
- Каждый вход — попытка с номером: более поздняя попытка, `cancelAttempt()` (ушли с экрана) и
  выход отменяют предыдущую, её ответ не применяется. `generation` — поколение сессии.
- `restore()` — `restoreSession()` из хранилища; одновременные вызовы делят одно восстановление.
- `beginExternalSignIn()` — вход вне форм стора (биометрия): возвращает функцию приёма токенов,
  действующую, пока попытка актуальна. Токены проверяются `mainTokensSchema`.
- `logout()` — кнопка «Выйти»: локальный `signOut()` сразу, серверный `signOut` — с access
  уходящей сессии (`auth: false`, без тоста, таймаут 5 с). `signOut()` — только локально
  (истёкшая сессия, guard, удаление аккаунта). `signOutAll()` выходит локально только при
  успехе сервера и если сессия не сменилась.
- Подписки на сессию: `onSessionExpired` → сброс; `onTokenChange` со сменой поколения — сброс
  попытки и 2FA; непустой токен при `Unauthenticated` без 2FA → `Authenticated` (повтор refresh
  после временной ошибки).
- `enable2FA`/`disable2FA` — проброс в API, статус не меняют.
- `AuthSessionGuard` (`isCurrentSession(sessionId)` по `session.sessionId`, `signOut()`)
  инжектится в `entities/user` через контракт — соседние слайсы не импортируют друг друга.
- Тесты — `model/__tests__/auth-store.test.ts`, `api/__tests__/session-guard.test.ts`.

## Зависимости

- `@shared/api` (`IMainApi`, `IMainSession`, `mainTokensSchema`) — только в адаптере и
  `auth.module.ts`; `@shared/lib/{session,contracts,models,di,http}`.
- Используется: `app` (DI, бутстрап, guard-хуки стека, `AppDataStore`), `features/sign-in`,
  `sign-up`, `sign-out`, `recovery-password` (валидация), `account-security`, `biometric`.

## Gotcha

- Переход между Public и Private стеком делает навигатор по `isAuthenticated` — стор и фичи не
  навигируют.
- `sessionId` текущей сессии — из ответа бэкенда, JWT не разбирается.
