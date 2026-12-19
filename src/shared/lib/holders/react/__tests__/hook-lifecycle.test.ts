import "../../__tests__/react-test-setup";

import { act } from "react-test-renderer";

import { controlledQuery, flush } from "../../__tests__/holder-test-utils";
import { renderHook } from "../../__tests__/hook-probe";
import { useEntity } from "../../entity/use-entity";
import { type RefetchTrigger } from "../../holder.types";
import { useMutation } from "../../mutation/use-mutation";

describe("hook lifecycle", () => {
  it("cancels a manual load on unmount", async () => {
    const query = controlledQuery<string>();
    const hook = await renderHook(() =>
      useEntity<string>({ queryFn: query.fn }),
    );

    hook.current.load();
    await hook.unmount();

    expect(query.calls[0].signal.aborted).toBe(true);
  });

  it("cancels a manual load when disabled", async () => {
    const query = controlledQuery<string>();
    const hook = await renderHook(() =>
      useEntity<string>({ queryFn: query.fn, enabled: true }),
    );

    hook.current.load();
    await hook.rerender(() =>
      useEntity<string>({ queryFn: query.fn, enabled: false }),
    );

    expect(query.calls[0].signal.aborted).toBe(true);
  });

  it("uses a queryFn that appears after the first render", async () => {
    const fetchUser = async () => ({ data: "user" });
    const hook = await renderHook(() =>
      useEntity<string>({ queryFn: undefined }),
    );

    await hook.rerender(() => useEntity<string>({ queryFn: fetchUser }));
    await act(async () => {
      await hook.current.load();
    });
    expect(hook.current.data).toBe("user");

    await hook.rerender(() => useEntity<string>({ queryFn: undefined }));

    let message: string | undefined;

    await act(async () => {
      message = (await hook.current.load()).error?.message;
    });
    expect(message).toContain("queryFn is not configured");
  });

  it("uses a mutationFn that appears after the first render", async () => {
    const hook = await renderHook(() => useMutation<void, number>({}));

    await hook.rerender(() =>
      useMutation<void, number>({ mutationFn: async () => ({ data: 1 }) }),
    );

    let data: number | null = null;

    await act(async () => {
      data = (await hook.current.mutate()).data;
    });
    expect(data).toBe(1);
  });

  it("accepts a function as a watch value", async () => {
    const value = () => 1;
    const query = controlledQuery<number>();

    const hook = await renderHook(() =>
      useEntity<number, () => number>({ queryFn: query.fn, watch: [value] }),
    );

    await hook.rerender(() =>
      useEntity<number, () => number>({ queryFn: query.fn, watch: [value] }),
    );

    expect(query.calls).toHaveLength(1);
    expect(query.calls[0].args[0]).toBe(value);
  });

  it("ignores new functions inside watch values", async () => {
    const query = controlledQuery<number>();

    type Filter = { id: number; isVisible: () => boolean };
    const useFilteredEntity = (id: number) =>
      useEntity<number, Filter>({
        queryFn: query.fn,
        watch: [{ id, isVisible: () => true }],
      });

    const hook = await renderHook(() => useFilteredEntity(1));

    await hook.rerender(() => useFilteredEntity(1));
    expect(query.calls).toHaveLength(1);

    await hook.rerender(() => useFilteredEntity(2));
    expect(query.calls).toHaveLength(2);
  });

  it("refetches by trigger while the first load is in flight", async () => {
    let fire = () => {};
    const trigger: RefetchTrigger = callback => {
      fire = callback;

      return () => {};
    };
    const query = controlledQuery<string>();

    await renderHook(() =>
      useEntity<string>({
        queryFn: query.fn,
        autoLoad: true,
        refetchOn: [trigger],
      }),
    );

    act(() => {
      fire();
    });
    await act(flush);

    expect(query.calls).toHaveLength(2);
    expect(query.calls[0].signal.aborted).toBe(true);
  });

  it("refetch by trigger uses the current watch args after a canceled change", async () => {
    let fire = () => {};
    const trigger: RefetchTrigger = callback => {
      fire = callback;

      return () => {};
    };
    const calls: string[] = [];
    const queryFn = async (query: string) => {
      calls.push(query);

      return query === "B" && calls.length === 2
        ? { error: { message: "canceled", isCanceled: true } }
        : { data: query };
    };
    const useQuery = (query: string) =>
      useEntity<string, string>({
        queryFn,
        watch: [query],
        refetchOn: [trigger],
      });

    const hook = await renderHook(() => useQuery("A"));

    await act(flush);
    await hook.rerender(() => useQuery("B"));
    await act(flush);
    expect(hook.current.args).toBe("A");

    act(() => {
      fire();
    });
    await act(flush);

    expect(calls).toEqual(["A", "B", "B"]);
    expect(hook.current.data).toBe("B");
  });
});
