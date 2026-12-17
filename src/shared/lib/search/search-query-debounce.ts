export interface ISearchQueryDebounce {
  /** Новый запрос: непустой — после паузы `delay`, пустой — сразу. */
  push: (query: string) => void;
  /** Отменить отложенный запрос. */
  cancel: () => void;
}

/**
 * Отложенный запрос поиска: каждый `push` сбрасывает ожидание, очистка не ждёт
 * паузы ввода.
 */
export const createSearchQueryDebounce = (
  delay: number,
  flush: (query: string) => void,
): ISearchQueryDebounce => {
  let timer: ReturnType<typeof setTimeout> | null = null;

  const cancel = () => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
  };

  return {
    push: query => {
      cancel();
      if (!query) {
        flush("");

        return;
      }
      timer = setTimeout(() => {
        timer = null;
        flush(query);
      }, delay);
    },
    cancel,
  };
};
