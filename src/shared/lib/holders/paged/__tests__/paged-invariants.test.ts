import { flush, seededRandom } from "../../__tests__/holder-test-utils";
import {
  type IApiResponse,
  type IOffsetContext,
  type ITotalPage,
} from "../../holder.types";
import { PagedHolder } from "../paged-holder";

const SEEDS = 600;
const STEPS = 30;
const QUERIES = ["a", "b"] as const;

type Query = (typeof QUERIES)[number];

interface ICall {
  page: IOffsetContext;
  query: Query;
  resolve: (value: IApiResponse<ITotalPage<string>>) => void;
  isSettled: boolean;
}

/** Сервер: у выдачи `query` — `total` элементов `query:индекс`. */
const pageOf = (
  query: Query,
  offset: number,
  limit: number,
  total: number,
) => ({
  items: Array.from(
    { length: Math.max(0, Math.min(limit, total - offset)) },
    (_, index) => `${query}:${offset + index}`,
  ),
  total,
});

/**
 * Случайные load / refresh / goToPage / setPageSize / cancel / reset и ответы
 * (успех, ошибка, отмена) с меняющимся total. Инвариант: показанные строки —
 * ровно строки показанных args, page и pageSize; страница в диапазоне при
 * успехе; при ошибке строки либо пусты, либо этих же параметров. Ручная
 * запись — строки показанных параметров; оптимистичное удаление после отката
 * не нарушает инвариант, даже если между ними пришли ответы.
 */
/** `trace` — операции сценария для сообщения об ошибке. */
const runScenario = async (seed: number, trace: string[]) => {
  const next = seededRandom(seed);
  const calls: ICall[] = [];
  const totals: Record<Query, number> = { a: next(8), b: next(8) };
  const holder = new PagedHolder<string, Query>({
    pageSize: 1 + next(3),
    initialPage: 1 + next(3),
    queryFn: (page, query) =>
      new Promise(resolve => {
        calls.push({ page, query, resolve, isSettled: false });
      }),
  });
  const pending = () =>
    calls.filter(call => !call.page.signal.aborted && !call.isSettled);

  const expectConsistent = () => {
    const query = holder.args;
    const offset = (holder.page - 1) * holder.pageSize;

    if (holder.items.length > 0) {
      expect(query).toBeDefined();
      holder.items.forEach((value, index) =>
        expect(value).toBe(`${String(query)}:${offset + index}`),
      );
      expect(holder.items.length).toBeLessThanOrEqual(holder.pageSize);
    }

    if (holder.isSuccess) {
      expect(holder.page).toBeGreaterThanOrEqual(1);
      expect(holder.page).toBeLessThanOrEqual(holder.pageCount);
    }
  };

  for (let step = 0; step < STEPS; step++) {
    const op = next(11);

    trace.push(String(op));
    switch (op) {
      case 0:
        holder.load(QUERIES[next(2)]);
        break;
      case 1:
        holder.refresh();
        break;
      case 2:
        holder.goToPage(1 + next(5));
        break;
      case 3:
        holder.setPageSize(1 + next(3));
        break;
      case 4:
        holder.cancel();
        break;
      case 5:
        if (next(4) === 0) holder.reset();
        else totals[QUERIES[next(2)]] = next(8);
        break;
      case 10: {
        const query = holder.args;

        const pages = Math.max(
          1,
          Math.ceil(totals[query ?? "a"] / holder.pageSize),
        );

        // Ручная запись — существующей страницы показанных параметров.
        if (query === undefined || holder.page > pages) break;

        const { items, total } = pageOf(
          query,
          (holder.page - 1) * holder.pageSize,
          holder.pageSize,
          totals[query],
        );

        holder.setItems(items, total);
        break;
      }
      default: {
        const open = pending();
        const call = open[next(open.length || 1)];

        if (call) {
          const kind = next(4);

          call.isSettled = true;
          call.resolve(
            kind === 1
              ? { error: { message: "fail" } }
              : kind === 2
                ? { error: { message: "canceled", isCanceled: true } }
                : {
                    data: pageOf(
                      call.query,
                      call.page.offset,
                      call.page.limit,
                      totals[call.query],
                    ),
                  },
          );
        }
        await flush();
      }
    }

    expect(pending().length).toBeLessThanOrEqual(1);
    if (!holder.isBusy) expectConsistent();
  }
};

describe("PagedHolder invariants", () => {
  it("shows rows of the shown parameters only", async () => {
    for (let seed = 1; seed <= SEEDS; seed++) {
      const trace: string[] = [];

      try {
        await runScenario(seed, trace);
      } catch (error) {
        const steps = trace.join(" ");

        throw new Error(
          `seed ${seed} [${steps}]: ${(error as Error).message}`,
          {
            cause: error,
          },
        );
      }
    }
  });
});
