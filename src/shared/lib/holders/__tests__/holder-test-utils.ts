import { type IApiResponse, type IRequestContext } from "../holder.types";

export interface TestItem {
  id: number;
  name: string;
}

export const item = (id: number, name = `item-${id}`): TestItem => ({
  id,
  name,
});

export const keyOf = (value: TestItem) => value.id;

export const cancelError = { message: "canceled", isCanceled: true };

export const cancelResponse: IApiResponse<never> = { error: cancelError };

export const deferred = <T>() => {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });

  return { promise, resolve, reject };
};

/** Контекст запроса: объект с настоящим `AbortSignal` (не аргумент с полем signal). */
const isRequestContext = (value: unknown): value is IRequestContext =>
  typeof value === "object" &&
  value !== null &&
  (value as { signal?: unknown }).signal instanceof AbortSignal;

/** Управляемый запрос: каждый вызов — свой deferred; сигналы вызовов сохраняются. */
export const controlledQuery = <TResponse>() => {
  const calls: {
    args: unknown[];
    signal: AbortSignal;
    resolve: (value: IApiResponse<TResponse>) => void;
    reject: (reason?: unknown) => void;
  }[] = [];

  const fn = (...args: unknown[]) => {
    // Контекст — ровно один аргумент: при двух кандидатах (поле signal в
    // аргументах) выбор был бы угадыванием — тест падает явно.
    const contexts = args.filter(isRequestContext);

    if (contexts.length !== 1) {
      throw new Error(
        `controlledQuery: expected one request context, got ${contexts.length}`,
      );
    }

    const [context] = contexts;

    const call = deferred<IApiResponse<TResponse>>();

    calls.push({
      args,
      signal: context.signal,
      resolve: call.resolve,
      reject: call.reject,
    });

    return call.promise;
  };

  return { fn, calls };
};

export const flush = async () => {
  for (let i = 0; i < 5; i++) await Promise.resolve();
};

/**
 * Детерминированный генератор Парка — Миллера (MINSTD): сценарий теста свойств
 * воспроизводится по seed. Модуль простой — младшие разряды не периодичны.
 */
export const seededRandom = (seed: number) => {
  let state = seed % 2147483647 || 1;

  return (max: number) => {
    state = (state * 48271) % 2147483647;

    return Math.floor((state / 2147483647) * max);
  };
};
