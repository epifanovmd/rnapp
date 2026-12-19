---
module: entities/audit
summary: Журнал действий текущего пользователя — лента по курсору сервера и живые события audit:created.
---

# audit

Свои события безопасности: страницы по непрозрачному курсору бэкенда, новые события по сокету
встают в начало ленты.

## Public API

| Экспорт          | Что                                                                                        |
| ---------------- | ------------------------------------------------------------------------------------------ |
| `IAuditStore`    | `eventsHolder` (`FeedHolder`), `events`, `load`, `refresh`, `loadMore`, `prepend`, `reset` |
| `IAuditRealtime` | `SupportInitialize`: подписка на время сессии                                              |
| `auditModule`    | DI-регистрация (оба singleton)                                                             |

## Устройство

- `model/store.ts` — `AuditStore` на `FeedHolder` (`@shared/lib/holders`):
  `IMainApi.getMyAudit({ cursor, limit: 20 }, { signal })`; курсор следующей страницы —
  `nextCursor` ответа (`null` — страниц больше нет).
- Устаревшие ответы отбрасывает холдер: новый `load()` и `reset()` отменяют идущие
  `load`/`loadMore` (в том числе ответ, пришедший после выхода); `loadMore` не уходит во время
  `load`. `refresh()` — pull-to-refresh: первая страница фоном (`isRefreshing`).
- `prepend(event)` — после начала первой загрузки и без дубля по `id`; во время загрузки
  или обновления ленты событие сохраняется после ответа (холдер держит буфер).
- `model/realtime.ts` — `audit:created` → `prepend`; после любого подключения сокета (в том
  числе первого: события до него не доставлены) лента фоново перечитывается `refresh()`, если
  уже грузилась — в том числе во время идущего обновления (оно перезапускается: ответ мог
  быть собран до подключения).
- Тесты — `model/__tests__/audit-{store,realtime}.test.ts`.

## Зависимости

- `@shared/api` (`IMainApi`), `@shared/lib/{holders,socket,di}`.
- Используется: `app` (DI, `AppDataStore` — старт realtime и `reset` при выходе),
  `pages/stack/audit`.
