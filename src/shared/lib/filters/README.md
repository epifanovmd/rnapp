---
module: shared/lib/filters
summary: Состояние фильтров списка — фильтры с любым типом значения, выбор из вариантов (в том числе загружаемых холдером) и вкладываемые группы с черновым и применённым значением.
---

# filters

Синхронное UI-состояние фильтров: черновик правит пользователь, `apply()` переносит
его в применённое значение, из применённого строится запрос списка. Асинхронная
загрузка — в `@shared/lib/holders`: список грузится по
`watch: [filters.applied]`, варианты выбора — холдером списка.

## Public API

| Экспорт             | Что                                                                                                                                    |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `IFilter<T>`        | контракт фильтра: `value`, `applied`, `defaultValue`, флаги, действия                                                                  |
| `Filter<T>`         | фильтр с любым значением: строка, переключатель, диапазон, дата, объект                                                                |
| `SelectFilter<T>`   | выбор одного варианта; «ничего не выбрано» — `undefined` в типе значения                                                               |
| `MultiSelectFilter` | выбор нескольких: `toggle`, `isSelected`; порядок выбора не важен                                                                      |
| `FilterGroup`       | набор фильтров по ключам — сам `IFilter`, группы вкладываются                                                                          |
| `mapOptions`        | варианты из источника других элементов (DTO холдера) → `IFilterOption`                                                                 |
| типы                | `IFilterConfig`, `ISelectFilterConfig`, `IMultiSelectFilterConfig`, `IFilterOption`, `IOptionsSource`, `FilterOptions`, `FilterValues` |

```ts
const filters = new FilterGroup({
  query: new Filter({ defaultValue: "" }),
  period: new Filter<IRange<string>>({ defaultValue: {}, validate: isOrdered }),
  role: new SelectFilter<Role | undefined>({
    defaultValue: undefined,
    options: ROLES,
  }),
  tags: new MultiSelectFilter({ options: mapOptions(tagsHolder, toTagOption) }),
});

const users = usePaged({
  watch: [filters.applied], // { query, period, role, tags } — тип выводится
  queryFn: ({ offset, limit, signal }, f) =>
    api.getUsers({ offset, limit, ...toUsersParams(f) }, { signal }),
});
```

## Устройство

- **Новый вид фильтра** — `Filter<T>` со своим типом значения и `validate`; ядро не
  меняется. Значение неизменяемое (`observable.ref`): изменение — новым значением.
- **Действия**: `setValue` — черновик; `apply()` — применить; `cancel()` — черновик к
  применённому; `clear()` — черновик к умолчанию; `reset()` — черновик и применённое
  к умолчанию. Флаги: `isDraftDefault`, `isDefault` (фильтр не активен), `isDirty`
  (черновик не применён), `isValid` (черновик допустим).
- **Сравнение** значений — структурное, `equals` в конфиге заменяет его (в том
  числе в `isSelected` и проверке по вариантам); у `MultiSelectFilter` — как
  множества. `apply()` и `reset()` не меняют `applied`, если значение то же.
- **Варианты выбора** (`FilterOptions`) — статичный массив или `IOptionsSource`
  (`items` + `isSuccess`). Холдер списка (`CollectionHolder`) — источник без
  адаптера, если его элементы уже `IFilterOption`; иначе — `mapOptions`. Зависимый
  фильтр (модели по марке) — холдер вариантов с `watch` на черновик родителя.
- **`FilterGroup`**: `value`, `applied`, `defaultValue` — объекты по ключам; пока их
  наблюдают (`observer`, реакция), объект тот же, если значения фильтров те же по
  ссылке, — реакции на `applied` не срабатывают зря. `activeCount` — число активных
  фильтров набора (вложенная группа — один). `apply()` применяет допустимые фильтры
  и сбрасывает недопустимые.
  Перевод значений в параметры API — у потребителя (`queryFn`), не в фильтрах.
- Подписок и реакций нет — `dispose()` не нужен. Подписи, подсказки и свёрнутость
  списка вариантов — состояние UI, не модели.

## Зависимости

MobX, lodash (`isEqual`). Контракт `IOptionsSource` — структурный: модуль не
импортирует `holders`.

## Gotcha

- `apply()` с недопустимым черновиком (`isValid === false`) не применяет его, а
  сбрасывает фильтр к умолчанию. Кнопку «Применить» блокируют по `isValid`, если
  сброс нежелателен.
- Проверяется только черновик и только в `apply()`. `initialValue` и уже
  применённое значение не перепроверяются: если варианты зависимого фильтра
  сменились, прежнее применённое значение остаётся в `applied` до следующего
  `apply()`.
- Значение по умолчанию допустимо всегда, даже если его отвергает `validate`.
- Пока варианты источника не известны (загрузка, ошибка), значение не
  проверяется: `isValid` — `true`.
- Порог покрытия 100% (конфиг тестов проекта), как у `holders`.
