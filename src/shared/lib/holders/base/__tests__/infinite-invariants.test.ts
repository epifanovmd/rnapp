import { flush, seededRandom } from "../../__tests__/holder-test-utils";
import { FeedHolder } from "../../feed/feed-holder";
import { type IApiResponse } from "../../holder.types";
import { InfiniteHolder } from "../../infinite/infinite-holder";

const SEEDS = 600;
const STEPS = 40;
const ARGS = ["A", "B"] as const;
const PAGE = 2;

type Args = (typeof ARGS)[number];
type Kind = "infinite" | "feed";

interface IEntry {
  id: number;
  version: number;
  /** Порядок создания: больше — новее, лента сервера — по убыванию. */
  rank: number;
}

interface IPageRequest {
  args: Args;
  /** Смещение (`InfiniteHolder`) или курсор — `rank` последней строки (`FeedHolder`). */
  offset: number;
  cursor: string | null;
}

interface ICall {
  page: IPageRequest;
  /** Лента на момент запроса: ответ мог быть собран до событий. */
  snapshot: IEntry[];
  resolve: (value: IApiResponse<IEntry[]>) => void;
  signal: AbortSignal;
  isSettled: boolean;
}

type Holder = InfiniteHolder<IEntry, Args> | FeedHolder<IEntry, Args>;

/** Страница ленты: по смещению или после строки-курсора. */
const pageOf = (list: IEntry[], { offset, cursor }: IPageRequest) => {
  const start =
    cursor === null ? offset : list.filter(e => e.rank > Number(cursor)).length;

  return list.slice(start, start + PAGE);
};

const makeHolder = (
  kind: Kind,
  query: (
    page: IPageRequest,
    signal: AbortSignal,
  ) => Promise<IApiResponse<IEntry[]>>,
  /** Размер ленты и остаток после страницы — на момент последнего ответа. */
  sizes: (args: Args) => { total: number; rest: number },
): Holder => {
  const keyExtractor = (entry: IEntry) => entry.id;

  if (kind === "infinite") {
    return new InfiniteHolder<IEntry, Args>({
      keyExtractor,
      pageSize: PAGE,
      queryFn: async ({ offset, signal }, args) => {
        const response = await query({ args, offset, cursor: null }, signal);

        return response.error
          ? { error: response.error }
          : { data: { items: response.data ?? [], total: sizes(args).total } };
      },
    });
  }

  return new FeedHolder<IEntry, Args>({
    keyExtractor,
    pageSize: PAGE,
    queryFn: async ({ cursor, signal }, args) => {
      const response = await query(
        { args, offset: 0, cursor: cursor ?? String(Number.MAX_SAFE_INTEGER) },
        signal,
      );

      if (response.error) return { error: response.error };

      const items = response.data ?? [];
      const last = items[items.length - 1];
      const rest = sizes(args).rest > 0 && last !== undefined;

      return {
        data: { items, nextCursor: rest ? String(last.rank) : null },
      };
    },
  });
};

/**
 * Лента с событиями против сервера-эталона. События: «создано» (в начало
 * ленты текущих аргументов), «изменено», «удалено», «удалено и создано снова»
 * с тем же ключом. Во время загрузки первой
 * страницы — о любой строке; в остальное время — о показанных и не показанных
 * строках, но у `InfiniteHolder` без вставок и удалений показанных во время
 * дозагрузки: смещение такой гонки — свойство пагинации, а не холдера. Ответ собирается до
 * событий или к моменту ответа. Инварианты: без дублей; вне загрузки — начало
 * ленты своих аргументов (в том числе при ошибке) в последней версии. В конце — обход до конца: список равен ленте сервера.
 *
 * `trace` — операции сценария для сообщения об ошибке.
 */
const runScenario = async (kind: Kind, seed: number, trace: string[]) => {
  const next = seededRandom(seed);
  let lastRank = 100;
  const server: Record<Args, IEntry[]> = { A: [], B: [] };
  const calls: ICall[] = [];

  ARGS.forEach(args => {
    for (let i = 0; i < 5; i++)
      server[args].push({
        id: lastRank - i * 2 - (args === "A" ? 0 : 1),
        version: 0,
        rank: lastRank - i * 2 - (args === "A" ? 0 : 1),
      });
  });

  const sizesAt: Record<Args, { total: number; rest: number }> = {
    A: { total: 5, rest: 0 },
    B: { total: 5, rest: 0 },
  };
  const holder = makeHolder(
    kind,
    (page, signal) =>
      new Promise(resolve => {
        calls.push({
          page,
          snapshot: [...server[page.args]],
          resolve,
          signal,
          isSettled: false,
        });
      }),
    args => sizesAt[args],
  );
  const pending = () =>
    calls.filter(call => !call.signal.aborted && !call.isSettled);
  const respond = (call: ICall, outcome: number) => {
    const list = outcome === 1 ? call.snapshot : server[call.page.args];
    const page = pageOf(list, call.page);
    const start =
      call.page.cursor === null
        ? call.page.offset
        : list.filter(e => e.rank > Number(call.page.cursor)).length;

    sizesAt[call.page.args] = {
      total: list.length,
      rest: list.length - start - page.length,
    };
    call.isSettled = true;
    call.resolve(
      outcome === 0 ? { error: { message: "fail" } } : { data: page },
    );
  };
  const all = () => [...server.A, ...server.B];
  const ids = (entries: IEntry[]) => entries.map(entry => entry.id);

  for (let step = 0; step < STEPS; step++) {
    const args = ARGS[next(2)];
    const op = next(11);
    const isFirstLoading = holder.isBusy;
    // Вставка и удаление показанных во время подгрузки сдвигают смещение —
    // свойство пагинации `InfiniteHolder`; курсор ленты от них не зависит.
    const isPaging = holder.isLoadingMore && kind === "infinite";

    trace.push(`${op}:${args}`);
    switch (op) {
      case 0:
        holder.load(args);
        break;
      case 1:
        if (holder.args !== undefined) holder.refresh();
        break;
      case 2:
        holder.loadMore();
        break;
      case 3:
        holder.cancel();
        break;
      case 4: {
        const shown = holder.args;

        if (shown === undefined || isPaging) break;

        const entry = { id: ++lastRank, version: 0, rank: lastRank };

        server[shown].unshift(entry);
        holder.prependItem(entry);
        break;
      }
      case 5:
      case 6: {
        const shownIds = new Set(ids(holder.items));
        const targets = all().filter(
          entry =>
            isFirstLoading || !isPaging || !shownIds.has(entry.id) || op === 5,
        );
        const target = targets[next(targets.length || 1)];

        if (!target) break;
        if (op === 5) {
          const updated = { ...target, version: target.version + 1 };

          ARGS.forEach(key => {
            server[key] = server[key].map(entry =>
              entry.id === target.id ? updated : entry,
            );
          });
          holder.updateItem(target.id, updated);
        } else {
          ARGS.forEach(key => {
            server[key] = server[key].filter(entry => entry.id !== target.id);
          });
          holder.removeItem(target.id);
        }
        break;
      }
      case 7:
        if (next(4) === 0) holder.reset();
        break;
      case 8: {
        // Удалено и создано снова с тем же ключом — в начало ленты показанных.
        const shown = holder.args;
        const target = all()[next(all().length || 1)];

        if (shown === undefined || isPaging || !target) break;

        const entry = {
          id: target.id,
          version: target.version + 1,
          rank: ++lastRank,
        };

        ARGS.forEach(key => {
          server[key] = server[key].filter(e => e.id !== target.id);
        });
        server[shown].unshift(entry);
        holder.removeItem(target.id);
        holder.prependItem(entry);
        break;
      }
      default: {
        const open = pending();
        const call = open[next(open.length || 1)];

        if (call) respond(call, next(4));
        await flush();
      }
    }

    expect(new Set(ids(holder.items)).size).toBe(holder.items.length);

    if (!holder.isBusy && holder.args !== undefined) {
      const list = server[holder.args];

      // Показанное — начало ленты сервера: без пропусков, в последней версии.
      expect(holder.items).toEqual(list.slice(0, holder.items.length));
    }
  }

  const settleAll = async () => {
    for (let open = pending(); open.length > 0; open = pending()) {
      open.forEach(call => respond(call, 2));
      await flush();
    }
  };
  const key = holder.args;

  await settleAll();
  if (key === undefined) return;
  if (!holder.isSuccess) {
    holder.load(key);
    await settleAll();
  }
  while (holder.canLoadMore) {
    holder.loadMore();
    await settleAll();
  }

  expect(holder.items).toEqual(server[key]);
};

describe("BaseInfiniteHolder invariants with events", () => {
  it.each(["infinite", "feed"] as const)("%s", async kind => {
    for (let seed = 1; seed <= SEEDS; seed++) {
      const trace: string[] = [];

      try {
        await runScenario(kind, seed, trace);
      } catch (error) {
        const steps = trace.join(" ");

        throw new Error(
          `seed ${seed} [${steps}]: ${(error as Error).message}`,
          { cause: error },
        );
      }
    }
  });
});
