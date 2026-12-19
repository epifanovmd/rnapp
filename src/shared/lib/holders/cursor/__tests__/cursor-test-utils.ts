import { controlledQuery } from "../../__tests__/holder-test-utils";
import { type ICursorRequest, type ICursorWindow } from "../cursor.types";
import { CursorHolder } from "../cursor-holder";

/** Сообщения — строки с числовым порядком: больше — новее. */
export const sort = (left: string, right: string) =>
  Number(right) - Number(left);
export const keyExtractor = (value: string) => value;
export const window = (items: string[], hasMore = false, hasNewer = false) => ({
  data: { items, hasMore, hasNewer },
});

export const setup = () => {
  const query = controlledQuery<ICursorWindow<string>>();
  const holder = new CursorHolder<string>({
    queryFn: query.fn,
    keyExtractor,
    sort,
    limit: 3,
    pageLimit: 2,
  });
  const requestOf = (index: number) =>
    query.calls[index].args[0] as ICursorRequest;

  return { holder, query, requestOf };
};
