import { reaction } from "mobx";

import { flush, seededRandom } from "../../__tests__/holder-test-utils";
import { testRuntime } from "../../__tests__/test-runtime";
import { type IApiResponse, type IRequestContext } from "../../holder.types";
import { PollingHolder } from "../polling-holder";

const INTERVAL = 10;
const ARGS = ["A", "B", undefined] as const;
const SEEDS = 1000;
const STEPS = 40;

type Args = (typeof ARGS)[number];

interface ICall {
  args: Args;
  signal: AbortSignal;
  resolve: (value: IApiResponse<string>) => void;
  isSettled: boolean;
  /** Сигнал был отменён ещё до вызова запроса. */
  isAbortedAtIssue: boolean;
}

const pick = <T>(next: (max: number) => number, values: readonly T[]): T =>
  values[next(values.length)];

/** Операции, которым разрешено отменять идущий запрос. */
const CANCELING = new Set([
  "start",
  "stop",
  "reset",
  "refresh",
  "load",
  "cancel",
]);

/**
 * Случайная последовательность операций над опросом с реакциями потребителя на
 * статус. После каждого шага проверяются инварианты:
 * - не больше одного неотменённого запроса, запрос не уходит отменённым;
 * - идущий запрос отменяют только явные операции (`CANCELING`), но не ход
 *   времени, смена активности, ответы и `refetch` во время опроса (без опроса
 *   `refetch` — это `refresh`);
 * - после `stop`/`reset` запросов нет, и время их не создаёт;
 * - в неактивном приложении время запросов не создаёт;
 * - ручной `refresh()` во время опроса — с аргументами запуска;
 * - идущий опрос в активном приложении без запроса за интервал делает запрос
 *   с аргументами запуска;
 * - остановка из реакции на аргументы отменяет запрос до отправки.
 */
/** `trace` — операции сценария для сообщения об ошибке. */
const runScenario = async (seed: number, trace: string[]) => {
  const next = seededRandom(seed);
  const calls: ICall[] = [];
  let isActive = next(4) !== 0;
  let onActivity: (value: boolean) => void = () => {};
  let polling: { args: Args } | null = null;
  const holder = new PollingHolder<string, Args>({
    interval: INTERVAL,
    activity: {
      get isActive() {
        return isActive;
      },
      onChange: callback => {
        onActivity = callback;

        return () => {
          onActivity = () => {};
        };
      },
    },
    queryFn: (args: Args, context: IRequestContext) =>
      new Promise(resolve => {
        calls.push({
          args,
          signal: context.signal,
          resolve,
          isSettled: false,
          isAbortedAtIssue: context.signal.aborted,
        });
      }),
  });
  const pending = () =>
    calls.filter(call => !call.signal.aborted && !call.isSettled);
  const settle = (call: ICall, response: IApiResponse<string>) => {
    call.isSettled = true;
    call.resolve(response);
  };
  const advance = async (ms: number) => {
    testRuntime.advanceTimersByTime(ms);
    await flush();
  };

  // Реакции потребителя на статус — источник повторного входа. Остановка из
  // реакции обновляет модель теста.
  const reactionKind = next(5);
  const disposers: (() => void)[] = [];
  /** Запросы, ушедшие после остановки из реакции на аргументы. */
  let leakedAfterStop = 0;

  if (reactionKind === 1) {
    disposers.push(
      reaction(
        () => holder.isRefreshing,
        value => {
          if (value && next(3) === 0) holder.cancel();
        },
      ),
    );
  }
  if (reactionKind === 2) {
    disposers.push(
      reaction(
        () => holder.isSuccess,
        value => {
          if (value && next(3) === 0) holder.refetch();
        },
      ),
    );
  }
  if (reactionKind === 3) {
    disposers.push(
      reaction(
        () => holder.isRefreshing,
        value => {
          if (value && next(5) === 0) {
            holder.stop();
            polling = null;
          }
        },
      ),
    );
  }

  if (reactionKind === 4) {
    disposers.push(
      reaction(
        () => holder.args,
        () => {
          if (next(3) === 0) {
            holder.stop();
            polling = null;
            // Запуск, опубликовавший аргументы, синхронен: к микрозадаче его
            // запрос либо не ушёл, либо отменён.
            queueMicrotask(() => {
              if (pending().length > 0) leakedAfterStop++;
            });
          }
        },
      ),
    );
  }

  /** Операция не из `CANCELING` не отменяет идущие запросы. */
  const expectKept = (
    before: ICall[],
    operation: string,
    wasPolling: boolean,
  ) => {
    if (CANCELING.has(operation)) return;
    if (operation === "refetch" && !wasPolling) return;

    // Реакция потребителя может остановить или отменить — это её право.
    if (reactionKind === 1 || reactionKind === 3 || reactionKind === 4) return;

    before.forEach(call => expect(call.signal.aborted).toBe(false));
  };

  for (let step = 0; step < STEPS; step++) {
    const before = pending();
    const wasPolling = holder.isPolling;
    let operation: string;

    switch (next(16)) {
      case 0: {
        const args = pick(next, ARGS);

        operation = "start";
        holder.start(args);
        polling = { args };
        break;
      }
      case 1:
        operation = "stop";
        holder.stop();
        polling = null;
        break;
      case 2:
        operation = "reset";
        holder.reset();
        polling = null;
        break;
      case 3:
        operation = "refetch";
        holder.refetch();
        break;
      case 4: {
        operation = "refresh";
        const count = calls.length;

        holder.refresh();

        const issued = calls[count];

        if (polling && holder.isPolling && issued) {
          expect(issued.args).toBe(polling.args);
        }
        break;
      }
      case 5:
        operation = "refresh";
        holder.refresh(pick(next, ARGS));
        break;
      case 6:
        operation = "load";
        holder.load(pick(next, ARGS));
        break;
      case 7:
        operation = "cancel";
        holder.cancel();
        break;
      case 8:
        operation = "activity";
        isActive = !isActive;
        onActivity(isActive);
        break;
      case 9:
      case 10:
      case 11: {
        operation = "time";
        const count = calls.length;

        await advance(next(INTERVAL * 2 + 2));

        if (!isActive) expect(calls.length).toBe(count);
        break;
      }
      default: {
        operation = "response";
        const open = pending();
        const call = open[next(open.length || 1)];

        if (call) {
          const kind = next(3);

          settle(
            call,
            kind === 0
              ? { data: String(call.args) }
              : kind === 1
                ? { error: { message: "fail" } }
                : { error: { message: "canceled", isCanceled: true } },
          );
        }
        await flush();
      }
    }

    trace.push(operation);
    expect(pending().length).toBeLessThanOrEqual(1);
    expect(calls.some(call => call.isAbortedAtIssue)).toBe(false);
    expect(leakedAfterStop).toBe(0);
    expectKept(before, operation, wasPolling);

    if (!holder.isPolling && pending().length === 0) {
      const count = calls.length;

      await advance(INTERVAL * 3);
      expect(calls.length).toBe(count);
    }

    // Реакция вида 2 сама запускает запрос (refetch без опроса — это refresh).
    if ((operation === "stop" || operation === "reset") && reactionKind !== 2) {
      expect(pending()).toHaveLength(0);
    }

    // Живучесть: опрос идёт, приложение активно, запроса нет — запрос опроса с
    // аргументами запуска появится через интервал. Реакция потребителя может
    // отменить тик до отправки: тогда — через следующий, ждём до 10 интервалов.
    if (holder.isPolling && polling && isActive && pending().length === 0) {
      const count = calls.length;

      for (
        let i = 0;
        i < 10 && calls.length === count && holder.isPolling;
        i++
      ) {
        await advance(INTERVAL);
      }

      if (holder.isPolling && polling) {
        const issued = calls.slice(count);

        expect(issued.length).toBeGreaterThanOrEqual(1);
        expect(issued[0].args).toBe(polling.args);
      }
    }
  }

  disposers.forEach(dispose => dispose());
  holder.stop();
};

describe("PollingHolder invariants", () => {
  beforeEach(() => {
    testRuntime.useFakeTimers();
  });

  afterEach(() => {
    testRuntime.useRealTimers();
  });

  it("hold for random sequences of operations and consumer reactions", async () => {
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
