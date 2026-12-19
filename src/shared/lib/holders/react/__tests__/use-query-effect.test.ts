import "../../__tests__/react-test-setup";

import { act } from "react-test-renderer";

import { renderHook } from "../../__tests__/hook-probe";
import { testRuntime } from "../../__tests__/test-runtime";
import { type RefetchTrigger } from "../../holder.types";
import { type IQueryEffectOptions, useQueryEffect } from "../use-query-effect";

const target = () => ({
  start: testRuntime.fn(),
  stop: testRuntime.fn(),
  refetch: testRuntime.fn(),
});

const triggerSource = () => {
  const listeners = new Set<() => void>();
  const trigger: RefetchTrigger = callback => {
    listeners.add(callback);

    return () => listeners.delete(callback);
  };

  return {
    trigger,
    fire: () => listeners.forEach(listener => listener()),
    get size() {
      return listeners.size;
    },
  };
};

describe("useQueryEffect", () => {
  it("does nothing without watch or autoLoad", async () => {
    const spies = target();

    await renderHook(() => useQueryEffect<void>(spies, {}));

    expect(spies.start).not.toHaveBeenCalled();
  });

  it("loads once on mount with autoLoad and stops on unmount", async () => {
    const spies = target();
    const hook = await renderHook(() =>
      useQueryEffect<void>(spies, { autoLoad: true }),
    );

    await hook.rerender(() => useQueryEffect<void>(spies, { autoLoad: true }));
    expect(spies.start).toHaveBeenCalledTimes(1);

    await hook.unmount();
    expect(spies.stop).toHaveBeenCalled();
  });

  it("restarts on structural args change only", async () => {
    const spies = target();
    const options = (
      query: string,
    ): IQueryEffectOptions<{ query: string }> => ({
      watch: [{ query }],
    });
    const hook = await renderHook(() => useQueryEffect(spies, options("a")));

    await hook.rerender(() => useQueryEffect(spies, options("a")));
    expect(spies.start).toHaveBeenCalledTimes(1);
    expect(spies.start).toHaveBeenLastCalledWith({ query: "a" });

    await hook.rerender(() => useQueryEffect(spies, options("b")));
    expect(spies.stop).toHaveBeenCalledTimes(1);
    expect(spies.start).toHaveBeenCalledTimes(2);
    expect(spies.start).toHaveBeenLastCalledWith({ query: "b" });
  });

  it("stops when disabled and starts again when enabled", async () => {
    const spies = target();
    const hook = await renderHook(() =>
      useQueryEffect<number>(spies, { watch: [1], enabled: false }),
    );

    expect(spies.start).not.toHaveBeenCalled();

    await hook.rerender(() =>
      useQueryEffect<number>(spies, { watch: [1], enabled: true }),
    );
    expect(spies.start).toHaveBeenCalledWith(1);

    spies.stop.mockClear();
    await hook.rerender(() =>
      useQueryEffect<number>(spies, { watch: [1], enabled: false }),
    );
    expect(spies.stop).toHaveBeenCalled();
  });

  it("refetches on triggers while active, with the latest refetch", async () => {
    const source = triggerSource();
    const first = target();
    const latest = target();
    const hook = await renderHook(() =>
      useQueryEffect<void>(first, {
        autoLoad: true,
        refetchOn: [source.trigger],
      }),
    );

    expect(source.size).toBe(1);

    await hook.rerender(() =>
      useQueryEffect<void>(
        { ...latest, start: first.start, stop: first.stop },
        { autoLoad: true, refetchOn: [source.trigger] },
      ),
    );
    act(() => source.fire());

    expect(first.refetch).not.toHaveBeenCalled();
    expect(latest.refetch).toHaveBeenCalledTimes(1);

    await hook.unmount();
    expect(source.size).toBe(0);
  });

  it("does not subscribe triggers while inactive", async () => {
    const source = triggerSource();

    await renderHook(() =>
      useQueryEffect<void>(target(), { refetchOn: [source.trigger] }),
    );

    expect(source.size).toBe(0);
  });
});
