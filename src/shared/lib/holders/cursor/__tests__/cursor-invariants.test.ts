import { flush, seededRandom } from "../../__tests__/holder-test-utils";
import { type IApiResponse } from "../../holder.types";
import { type ICursorRequest, type ICursorWindow } from "../cursor.types";
import { CursorHolder } from "../cursor-holder";

const SEEDS = 2500;
const STEPS = 40;
const CHATS = ["a", "b"] as const;
const SIZE = 12;

type Chat = (typeof CHATS)[number];

interface ICall {
  request: ICursorRequest;
  /** История на момент запроса: ответ мог быть собран до событий. */
  snapshot: string[];
  resolve: (value: IApiResponse<ICursorWindow<string>>) => void;
  isSettled: boolean;
}

/** Сообщение `чат:номер`; больше номер — новее. */
const numberOf = (value: string) => Number(value.split(":")[1]);
const chatOf = (value: string) => value.split(":")[0];
const sort = (left: string, right: string) => numberOf(right) - numberOf(left);

/**
 * Окно истории `all` (первым — новое) по запросу. Опора `before` / `after` —
 * по порядку, а не по наличию: удалённый ключ — тоже опора.
 */
const windowOf = (
  all: readonly string[],
  request: Omit<ICursorRequest, "signal" | "key">,
): ICursorWindow<string> => {
  const index = (key?: string) => all.findIndex(item => item === key);
  /** Сколько элементов новее `key`. */
  const newerThan = (key: string) =>
    all.filter(item => numberOf(item) > numberOf(key)).length;
  let start = 0;
  let end = Math.min(all.length, request.limit);

  if (request.before !== undefined) {
    start =
      all.length -
      all.filter(item => numberOf(item) < numberOf(request.before as string))
        .length;
    end = Math.min(all.length, start + request.limit);
  } else if (request.after !== undefined) {
    end = newerThan(request.after);
    start = Math.max(0, end - request.limit);
  } else if (request.around !== undefined && index(request.around) !== -1) {
    start = Math.max(0, index(request.around) - Math.floor(request.limit / 2));
    end = Math.min(all.length, start + request.limit);
  }

  return {
    items: all.slice(start, end),
    hasMore: end < all.length,
    hasNewer: start > 0,
  };
};

/**
 * Случайные load / refresh / loadMore / loadNewer / navigateTo / receive /
 * setItems / cancel / reset и ответы (успех, ошибка, отмена; собранные до
 * событий или к моменту ответа). История чатов меняется: новые сообщения,
 * удаления (в том числе краёв окна), повторная доставка и восстановление
 * удалённого — события `receive` и `removeItem`. Инварианты на каждом шаге: один запрос за раз,
 * окно упорядочено и без дублей, после ответа — элементы своего чата, без
 * запросов — сплошной кусок истории до закрытых краёв, успешный переход
 * показывает цель в её чате. В конце (без ответов `null` — «пустой
 * ленты») — обход до краёв: окно равно истории чата точно, по порядку.
 *
 * `trace` — операции сценария для сообщения об ошибке.
 */
const runScenario = async (seed: number, trace: string[]) => {
  const next = seededRandom(seed);
  const history: Record<Chat, string[]> = { a: [], b: [] };
  const removed: Record<Chat, string[]> = { a: [], b: [] };

  CHATS.forEach(chat => {
    for (let i = SIZE; i >= 1; i--) history[chat].push(`${chat}:${i}`);
  });

  const isTruthful = next(2) === 0;
  const calls: ICall[] = [];
  const holder = new CursorHolder<string>({
    keyExtractor: value => value,
    sort,
    limit: 3,
    pageLimit: 2,
    queryFn: request =>
      new Promise(resolve => {
        calls.push({
          request,
          snapshot: [...history[request.key as Chat]],
          resolve,
          isSettled: false,
        });
      }),
  });
  const pending = () =>
    calls.filter(call => !call.request.signal.aborted && !call.isSettled);
  const respond = (call: ICall, kind: number) => {
    call.isSettled = true;
    call.resolve(
      kind === 0
        ? { error: { message: "fail" } }
        : kind === 1
          ? { error: { message: "canceled", isCanceled: true } }
          : kind === 2 && !isTruthful
            ? { data: null }
            : {
                data: windowOf(
                  kind === 3
                    ? call.snapshot
                    : history[call.request.key as Chat],
                  call.request,
                ),
              },
    );
  };
  let navigation: { target: string; result: Promise<boolean> } | null = null;

  for (let step = 0; step < STEPS; step++) {
    const chat = CHATS[next(2)];
    const op = next(16);

    trace.push(`${op}:${chat}`);
    switch (op) {
      case 0:
        holder.load(chat);
        navigation = null;
        break;
      case 1:
        holder.refresh();
        navigation = null;
        break;
      case 2:
        holder.loadMore();
        break;
      case 3:
        holder.loadNewer();
        break;
      case 4: {
        const target = `${holder.args ?? chat}:${1 + next(SIZE)}`;
        // Цель уже в окне и загрузки нет — контракт требует `true` сразу.
        const isShown =
          !holder.isBusy && holder.args !== undefined && holder.exists(target);
        const result = holder.navigateTo(target);

        if (isShown)
          expect(await Promise.race([result, Promise.resolve(null)])).toBe(
            true,
          );
        navigation = { target, result };
        break;
      }
      case 5: {
        const shown = holder.args as Chat | undefined;

        if (shown === undefined) break;

        // Новое сообщение: сначала в истории сервера, затем событие.
        const top = Math.max(
          0,
          ...[...history[shown], ...removed[shown]].map(numberOf),
        );
        const item = `${shown}:${top + 1}`;

        history[shown].unshift(item);
        holder.receive(item);
        break;
      }
      case 6:
        holder.cancel();
        break;
      case 7:
        holder.reset();
        navigation = null;
        break;
      case 8: {
        const at = `${chat}:${1 + next(SIZE)}`;
        const window = windowOf(history[chat], {
          limit: 1 + next(4),
          around: at,
        });

        holder.setItems(chat, window.items, window.hasMore, window.hasNewer);
        navigation = null;
        break;
      }
      case 9: {
        // Удалено сообщение: в половине случаев — показанное (окно может
        // опустеть и остаться без опорного ключа), иначе — любое в чате.
        const shown = holder.items;
        const item =
          next(2) === 0 && shown.length > 0
            ? shown[next(shown.length)]
            : history[chat][next(history[chat].length || 1)];

        if (item === undefined) break;

        const owner = chatOf(item) as Chat;

        history[owner] = history[owner].filter(value => value !== item);
        removed[owner].push(item);
        holder.removeItem(item);
        break;
      }
      case 10: {
        // Повторная доставка одного из новых сообщений показанного чата.
        const shown = holder.args as Chat | undefined;
        const newest = shown ? history[shown].slice(0, 3) : [];
        const item = newest[next(newest.length || 1)];

        if (item) holder.receive(item);
        break;
      }
      case 11: {
        // Удалённое сообщение восстановлено на своём месте.
        const shown = holder.args as Chat | undefined;
        const item = shown && removed[shown].pop();

        if (!shown || !item) break;
        history[shown] = [...history[shown], item].sort(sort);
        holder.receive(item);
        break;
      }
      default: {
        const open = pending();
        const call = open[next(open.length || 1)];

        if (call) respond(call, next(5));
        await flush();
      }
    }

    expect(pending().length).toBeLessThanOrEqual(1);

    const keys = holder.items;

    expect(new Set(keys).size).toBe(keys.length);
    expect([...keys].sort(sort)).toEqual(keys);

    if (!holder.isBusy && holder.args !== undefined) {
      keys.forEach(item => expect(chatOf(item)).toBe(holder.args));
    }

    // Окно без запросов — сплошной кусок истории: без пропусков, у закрытых
    // краёв — до начала и конца ленты.
    if (isTruthful && holder.isSuccess && pending().length === 0) {
      const all = history[holder.args as Chat];
      const from = keys.length > 0 ? all.indexOf(keys[0]) : 0;

      expect(keys).toEqual(all.slice(from, from + keys.length));
      // Пустое окно с обоими закрытыми краями — пустая история.
      if (!holder.hasNewer && (keys.length > 0 || !holder.hasMore))
        expect(from).toBe(0);
      if (!holder.hasMore && (keys.length > 0 || !holder.hasNewer))
        expect(from + keys.length).toBe(all.length);
    }

    if (navigation && !holder.isBusy) {
      const { target, result } = navigation;

      navigation = null;
      if (await result) {
        expect(holder.args).toBe(chatOf(target));
        expect(holder.exists(target)).toBe(true);
      }
    }
  }

  const settleAll = async () => {
    for (let open = pending(); open.length > 0; open = pending()) {
      open.forEach(call => respond(call, 4));
      await flush();
    }
  };
  const key = holder.args as Chat | undefined;

  await settleAll();
  if (!isTruthful || key === undefined || holder.args !== key) return;
  if (!holder.isSuccess) {
    holder.load(key);
    await settleAll();
  }
  while (holder.canLoadMore || holder.canLoadNewer) {
    if (holder.canLoadMore) holder.loadMore();
    else holder.loadNewer();
    await settleAll();
  }

  expect(holder.items).toEqual(history[key]);
};

/** Сиды частями: каждая укладывается в таймаут теста. */
const CHUNK = 500;
const CHUNKS = Array.from({ length: SEEDS / CHUNK }, (_, i) => i * CHUNK + 1);

describe("CursorHolder invariants", () => {
  it.each(CHUNKS)("hold for random sequences from seed %i", async from => {
    for (let seed = from; seed < from + CHUNK; seed++) {
      const trace: string[] = [];

      try {
        await runScenario(seed, trace);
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
