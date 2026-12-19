const globals = globalThis as typeof globalThis & { __TEST_RUNTIME__?: any };

/** Тестовый рантайм проекта (vitest или jest): таймеры, моки. */
export const testRuntime = globals.__TEST_RUNTIME__;
