/** Текущий запрос поиска вне состояния React: подписчики — только поле ввода. */
export interface ISearchQueryStore {
  get: () => string;
  /** Новое значение; то же самое подписчиков не будит. */
  set: (query: string) => void;
  subscribe: (listener: () => void) => () => void;
}

/** Хранилище запроса вне состояния React: get / set / subscribe. */
export const createSearchQueryStore = (initial = ""): ISearchQueryStore => {
  let query = initial;
  const listeners = new Set<() => void>();

  return {
    get: () => query,
    set: next => {
      if (next === query) return;
      query = next;
      listeners.forEach(listener => listener());
    },
    subscribe: listener => {
      listeners.add(listener);

      return () => {
        listeners.delete(listener);
      };
    },
  };
};
