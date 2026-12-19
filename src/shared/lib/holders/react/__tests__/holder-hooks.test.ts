import "../../__tests__/react-test-setup";

import { act } from "react-test-renderer";

import {
  controlledQuery,
  flush,
  item,
  keyOf,
  type TestItem,
} from "../../__tests__/holder-test-utils";
import { renderHook } from "../../__tests__/hook-probe";
import { testRuntime } from "../../__tests__/test-runtime";
import { useCollection } from "../../collection/use-collection";
import { useEntity } from "../../entity/use-entity";
import { useFeed } from "../../feed/use-feed";
import { type RefetchTrigger } from "../../holder.types";
import { useInfinite } from "../../infinite/use-infinite";
import { useKeyedMutation } from "../../mutation/use-keyed-mutation";
import { useMutation } from "../../mutation/use-mutation";
import { usePaged } from "../../paged/use-paged";
import { usePolling } from "../../polling/use-polling";

const manualTrigger = () => {
  const listeners = new Set<() => void>();
  const trigger: RefetchTrigger = callback => {
    listeners.add(callback);

    return () => listeners.delete(callback);
  };

  return {
    trigger,
    fire: () =>
      act(() => {
        listeners.forEach(listener => listener());
      }),
  };
};

describe("holder hooks", () => {
  it("create idle holders without options", async () => {
    const hook = await renderHook(() => [
      useEntity(),
      useCollection(),
      usePaged(),
      useInfinite(),
      useFeed(),
      usePolling(),
    ]);

    expect(hook.current.every(holder => holder.isIdle)).toBe(true);
  });

  it("useEntity returns a stable holder, loads by watch and cancels on unmount", async () => {
    const query = controlledQuery<string>();
    const hook = await renderHook(() =>
      useEntity<string, number>({ queryFn: query.fn, watch: [1] }),
    );
    const holder = hook.current;

    expect(holder.isLoading).toBe(true);

    await hook.rerender(() =>
      useEntity<string, number>({ queryFn: query.fn, watch: [1] }),
    );
    expect(hook.current).toBe(holder);
    expect(query.calls).toHaveLength(1);

    await hook.unmount();
    expect(query.calls[0].signal.aborted).toBe(true);
    expect(holder.isIdle).toBe(true);
  });

  it("useEntity calls the queryFn of the latest render", async () => {
    const first = testRuntime.fn(async () => ({ data: "first" }));
    const latest = testRuntime.fn(async () => ({ data: "latest" }));
    const hook = await renderHook(() => useEntity<string>({ queryFn: first }));

    await hook.rerender(() => useEntity<string>({ queryFn: latest }));
    await act(async () => {
      await hook.current.load();
    });

    expect(first).not.toHaveBeenCalled();
    expect(hook.current.data).toBe("latest");
  });

  it("refetches by trigger only after the holder started loading", async () => {
    const source = manualTrigger();
    const query = controlledQuery<TestItem[]>();
    const hook = await renderHook(() =>
      useCollection<TestItem>({
        queryFn: query.fn,
        keyExtractor: keyOf,
        enabled: true,
        refetchOn: [source.trigger],
      }),
    );

    await hook.rerender(() =>
      useCollection<TestItem>({
        queryFn: query.fn,
        keyExtractor: keyOf,
        autoLoad: true,
        refetchOn: [source.trigger],
      }),
    );
    hook.current.cancel();
    source.fire();
    expect(query.calls).toHaveLength(1);

    hook.current.load();
    await act(async () => {
      query.calls[1].resolve({ data: [item(1)] });
      await flush();
    });
    source.fire();

    expect(query.calls).toHaveLength(3);
    expect(hook.current.isRefreshing).toBe(true);
    expect(hook.current.get(1)).toEqual(item(1));
    await hook.unmount();
  });

  it("all query hooks refetch through their holder", async () => {
    const source = manualTrigger();
    const entityFn = testRuntime.fn(async () => ({ data: 1 }));
    const pageFn = testRuntime.fn(async () => ({ data: { items: [item(1)] } }));
    const feedFn = testRuntime.fn(async () => ({
      data: { items: [item(1)], nextCursor: null },
    }));
    const options = { autoLoad: true, refetchOn: [source.trigger] };

    const hook = await renderHook(() => ({
      entity: useEntity<number>({ queryFn: entityFn, ...options }),
      paged: usePaged<TestItem>({ queryFn: pageFn, ...options }),
      infinite: useInfinite<TestItem>({ queryFn: pageFn, ...options }),
      feed: useFeed<TestItem>({ queryFn: feedFn, ...options }),
    }));

    await act(flush);
    expect(hook.current.paged.isSuccess).toBe(true);
    expect(hook.current.infinite.isSuccess).toBe(true);
    expect(hook.current.feed.isSuccess).toBe(true);

    source.fire();
    await act(flush);
    expect(feedFn).toHaveBeenCalledTimes(2);
    expect(entityFn).toHaveBeenCalledTimes(2);
    expect(pageFn).toHaveBeenCalledTimes(4);

    await hook.unmount();
  });

  it("usePolling polls while enabled", async () => {
    testRuntime.useFakeTimers();

    const source = manualTrigger();
    const queryFn = testRuntime.fn(async (id: number) => ({ data: id }));
    const hook = await renderHook(() =>
      usePolling<number, number>({
        queryFn,
        interval: 100,
        watch: [1],
        refetchOn: [source.trigger],
      }),
    );

    await act(flush);
    expect(hook.current.isPolling).toBe(true);
    expect(hook.current.data).toBe(1);

    source.fire();
    await act(flush);
    expect(queryFn).toHaveBeenCalledTimes(2);

    await hook.rerender(() =>
      usePolling<number, number>({ queryFn, watch: [1], enabled: false }),
    );
    expect(hook.current.isPolling).toBe(false);
  });

  it("useMutation uses callbacks of the latest render", async () => {
    const first = testRuntime.fn();
    const latest = testRuntime.fn();
    const mutationFn = async (value: number) => ({ data: value * 2 });
    const hook = await renderHook(() =>
      useMutation<number, number>({ mutationFn, onSuccess: first }),
    );
    const holder = hook.current;

    await hook.rerender(() =>
      useMutation<number, number>({
        mutationFn,
        onSuccess: latest,
        onError: testRuntime.fn(),
        onSettled: testRuntime.fn(),
      }),
    );
    expect(hook.current).toBe(holder);

    await act(async () => {
      expect((await holder.mutate(2)).data).toBe(4);
    });
    expect(first).not.toHaveBeenCalled();
    expect(latest).toHaveBeenCalledWith(4, 2);

    const errors = await renderHook(() =>
      useMutation<void, number>({
        mutationFn: async () => ({ error: { message: "bad" } }),
        onError: testRuntime.fn(),
        onSettled: testRuntime.fn(),
      }),
    );

    await act(async () => {
      expect((await errors.current.mutate()).error).toEqual({ message: "bad" });
    });

    const empty = await renderHook(() => useMutation());

    expect(empty.current.isIdle).toBe(true);
  });

  it("useKeyedMutation tracks loading per key", async () => {
    const onSuccess = testRuntime.fn();
    const hook = await renderHook(() =>
      useKeyedMutation<string, string>({
        keyOf: id => id,
        mutationFn: async id => ({ data: id }),
        onSuccess,
      }),
    );

    await act(async () => {
      await hook.current.mutate("a");
    });

    expect(onSuccess).toHaveBeenCalledWith("a", "a");
    expect(hook.current.isLoading("a")).toBe(false);
  });
});
