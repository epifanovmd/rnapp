import "../../__tests__/react-test-setup";

import { createElement, type ReactNode } from "react";
import TestRenderer, { act } from "react-test-renderer";

import { ErrorBoundary } from "../../__tests__/error-boundary";
import { renderHook } from "../../__tests__/hook-probe";
import { testRuntime } from "../../__tests__/test-runtime";
import { EntityHolder } from "../../entity/entity-holder";
import { MutationHolder } from "../../mutation/mutation-holder";
import { whenActive, whenOnline } from "../../triggers";
import { createHolderContext } from "../createHolderContext";
import { useCombined } from "../use-combined";
import { useHolder } from "../use-holder";
import { useLatestCallback } from "../use-latest";
import { useStructuralValue } from "../use-structural-value";

describe("react helpers", () => {
  it("useHolder creates the instance once", async () => {
    const factory = testRuntime.fn(() => ({}));
    const hook = await renderHook(() => useHolder(factory));
    const first = hook.current;

    await hook.rerender(() => useHolder(factory));

    expect(hook.current).toBe(first);
    expect(factory).toHaveBeenCalledTimes(1);
  });

  it("useLatestCallback calls the function of the current render", async () => {
    type Fn = (value: number) => number;
    const hook = await renderHook(() =>
      useLatestCallback<Fn>(value => value + 1, "[test] fn"),
    );
    const stable = hook.current;

    expect(stable(1)).toBe(2);

    await hook.rerender(() =>
      useLatestCallback<Fn>(value => value * 10, "[test] fn"),
    );
    expect(hook.current).toBe(stable);
    expect(stable(2)).toBe(20);

    await hook.rerender(() => useLatestCallback<Fn>(undefined, "[test] fn"));
    expect(() => stable(3)).toThrow("[test] fn is not configured.");
  });

  it("useStructuralValue keeps the reference for equal values", async () => {
    const hook = await renderHook(() => useStructuralValue({ a: 1 }));
    const first = hook.current;

    await hook.rerender(() => useStructuralValue({ a: 1 }));
    expect(hook.current).toBe(first);

    await hook.rerender(() => useStructuralValue({ a: 2 }));
    expect(hook.current).toEqual({ a: 2 });
  });

  it("useCombined aggregates holders of the component", async () => {
    const entity = new EntityHolder<number>({ initialData: 1 });
    const mutation = new MutationHolder();
    const hook = await renderHook(() => useCombined(entity, mutation));

    expect(hook.current.isSuccess).toBe(false);
    expect(hook.current.isLoading).toBe(false);
  });

  it("createHolderContext shares a holder and fails outside its provider", async () => {
    const [Provider, useValue] = createHolderContext<{ id: number }>("Test");
    const value = { id: 1 };
    let received: { id: number } | undefined;
    const Consumer = () => {
      received = useValue();

      return null;
    };

    await act(async () => {
      TestRenderer.create(
        createElement(Provider, { value }, createElement(Consumer)),
      );
    });
    expect(received).toBe(value);

    const onError = testRuntime.fn();

    await act(async () => {
      TestRenderer.create(
        createElement(
          ErrorBoundary,
          { onError },
          createElement(Consumer) as ReactNode,
        ),
      );
    });
    expect(onError).toHaveBeenCalledWith(
      expect.objectContaining({
        message: "[Test] context is used outside of its Provider.",
      }),
    );
  });

  it("triggers subscribe to activity and network sources", () => {
    const listeners: ((isActive: boolean) => void)[] = [];
    const unsubscribe = testRuntime.fn();
    const activity = {
      isActive: true,
      onChange: (callback: (isActive: boolean) => void) => {
        listeners.push(callback);

        return unsubscribe;
      },
    };
    const callback = testRuntime.fn();

    expect(whenActive(activity)(callback)).toBe(unsubscribe);
    listeners[0](false);
    listeners[0](true);
    expect(callback).toHaveBeenCalledTimes(1);

    const network = { onOnline: testRuntime.fn(() => unsubscribe) };

    expect(whenOnline(network)(callback)).toBe(unsubscribe);
    expect(network.onOnline).toHaveBeenCalledWith(callback);
  });
});
