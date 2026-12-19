import { isEqualWith } from "lodash";
import { useState } from "react";

/** Функции — не данные запроса: в сравнении любые две функции равны. */
const ignoreFunctions = (left: unknown, right: unknown): boolean | undefined =>
  typeof left === "function" && typeof right === "function" ? true : undefined;

/**
 * Значение со стабильной ссылкой, пока оно структурно равно прежнему:
 * `watch: [{ query, sort }]` не перезапускает загрузку на каждом рендере.
 * Значение хранится в обёртке: функция не принимается за initializer React.
 * Функции в сравнении не участвуют — новая функция на каждом рендере не
 * перезапускает загрузку и не зацикливает рендер; остаётся прежняя.
 */
export const useStructuralValue = <T>(value: T): T => {
  const [stable, setStable] = useState(() => ({ value }));

  if (!isEqualWith(stable.value, value, ignoreFunctions)) {
    setStable({ value });

    return value;
  }

  return stable.value;
};
