import { type RefObject, useLayoutEffect, useRef, useState } from "react";

type AnyFn = (...args: never[]) => unknown;

/** Ref на значение последнего рендера. */
export const useLatestRef = <T>(value: T): RefObject<T> => {
  const ref = useRef(value);

  useLayoutEffect(() => {
    ref.current = value;
  });

  return ref;
};

/**
 * Стабильная обёртка над функцией из опций: холдер создаётся один раз, а
 * вызывает функцию текущего рендера. Функция может появиться или пропасть
 * между рендерами; вызов без неё — ошибка `<name> is not configured`, которую
 * холдер возвращает в результате.
 */
export const useLatestCallback = <TFn extends AnyFn>(
  fn: TFn | undefined,
  name: string,
): TFn => {
  const ref = useLatestRef(fn);
  const [stable] = useState(() => {
    const call = (...args: Parameters<TFn>) => {
      const current = ref.current;

      if (!current) throw new Error(`${name} is not configured.`);

      return current(...args);
    };

    // Обёртка вызывает функцию того же типа с теми же аргументами и возвращает
    // её результат; TypeScript не выводит это для обобщённого `TFn`.
    return call as unknown as TFn;
  });

  return stable;
};
