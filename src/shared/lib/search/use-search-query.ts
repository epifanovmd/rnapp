import { useEffect, useState } from "react";

import type { ISearchController } from "./use-search";

/**
 * Текущий текст запроса с перерисовкой на каждое изменение — для поля ввода.
 * Экрану достаточно `hasQuery` и `debouncedQuery`: подписка здесь
 * перерисовывает только того, кто её вызвал.
 */
export const useSearchQuery = (search: ISearchController): string => {
  const { getQuery, subscribeQuery } = search;
  const [query, setQuery] = useState(getQuery);

  useEffect(() => {
    setQuery(getQuery());

    return subscribeQuery(() => setQuery(getQuery()));
  }, [getQuery, subscribeQuery]);

  return query;
};
