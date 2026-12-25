import { useEffect, useState } from "react";

/** Пауза между шагами, мс: JS успевает обработать касания. */
const STEP_DELAY = 32;

/**
 * Сколько элементов тяжёлого экрана уже можно показать: сразу `initial`,
 * дальше по одному — два десятка графиков разом занимали бы JS почти секунду.
 */
export const useStagedCount = (total: number, initial: number): number => {
  const [count, setCount] = useState(Math.min(initial, total));

  useEffect(() => {
    if (count >= total) return;

    const timer = setTimeout(
      () => setCount(previous => previous + 1),
      STEP_DELAY,
    );

    return () => clearTimeout(timer);
  }, [count, total]);

  return count;
};
