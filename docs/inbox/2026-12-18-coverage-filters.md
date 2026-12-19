---
status: proposed
target: docs/50-tech/testing.md, .claude/rules/holders.md
date: 2026-12-18
---

# Порог покрытия распространяется на shared/lib/filters

## Ситуация

Фильтры вынесены из `holders` в `shared/lib/filters`; `jest.config.js` включает
оба модуля в `collectCoverageFrom` с порогом 100%. `testing.md` называет только
`src/shared/lib/holders/**`, правило `.claude/rules/holders.md` подгружается только
для `holders`.

## Предложение

1. `docs/50-tech/testing.md`, «Порог покрытия»: «`collectCoverageFrom` —
   `src/shared/lib/{holders,filters}/**` (без `index.ts`, `__tests__/` и `*.types.ts`,
   кроме `holder.types.ts`)…»
2. `.claude/rules/holders.md`: в `paths` добавить `"src/shared/lib/filters/**"`;
   первый пункт — «Порог покрытия **100%** (holders и filters)».

## Обоснование

Иначе правка фильтров без тестов уронит `yarn run check` неожиданно для агента.
