import "../../__tests__/react-test-setup";

import { act } from "react-test-renderer";

import { flush } from "../../__tests__/holder-test-utils";
import { renderHook } from "../../__tests__/hook-probe";
import { CollectionHolder } from "../../collection/collection-holder";
import { type IApiResponse, RequestStatus } from "../../holder.types";
import { KeyedMutationHolder } from "../keyed-mutation-holder";
import { MutationHolder } from "../mutation-holder";
import { useKeyedMutation } from "../use-keyed-mutation";
import { useMutation } from "../use-mutation";

interface IRow {
  id: string;
  title: string;
}

const manual = () => {
  const calls: ((value: IApiResponse<string>) => void)[] = [];
  const mutationFn = () =>
    new Promise<IApiResponse<string>>(resolve => {
      calls.push(resolve);
    });

  return { calls, mutationFn };
};

/** Список строк и оптимистичное удаление строки с откатом на место. */
const setup = async () => {
  const rows = new CollectionHolder<IRow>({
    keyExtractor: row => row.id,
    queryFn: async () => ({
      data: [
        { id: "a", title: "A" },
        { id: "b", title: "B" },
      ],
    }),
  });

  await rows.load();

  const removeOptimistically = (id: string) => {
    const before = rows.items;

    rows.removeItem(id);

    return () => rows.setItems(before);
  };

  return { rows, removeOptimistically };
};

const ids = (rows: CollectionHolder<IRow>) => rows.items.map(row => row.id);

describe("MutationHolder optimistic changes", () => {
  it("applies the change before the request and keeps it on success", async () => {
    const { rows, removeOptimistically } = await setup();
    const { calls, mutationFn } = manual();
    const holder = new MutationHolder<string, string>({
      mutationFn,
      optimistic: removeOptimistically,
    });

    const pending = holder.mutate("a");

    expect(ids(rows)).toEqual(["b"]);
    expect(holder.status).toBe(RequestStatus.Loading);

    calls[0]({ data: "ok" });
    expect((await pending).data).toBe("ok");
    expect(ids(rows)).toEqual(["b"]);
  });

  it("rolls back on a request error before onError", async () => {
    const { rows, removeOptimistically } = await setup();
    const seen: string[][] = [];
    const holder = new MutationHolder<string, string>({
      mutationFn: async () => ({ error: { message: "bad" } }),
      optimistic: removeOptimistically,
      onError: () => {
        seen.push(ids(rows));
      },
    });

    const result = await holder.mutate("a");

    expect(result.error).toEqual({ message: "bad" });
    expect(seen).toEqual([["a", "b"]]);
    expect(ids(rows)).toEqual(["a", "b"]);
  });

  it("does not roll back when a callback fails after a successful response", async () => {
    const { rows, removeOptimistically } = await setup();
    const holder = new MutationHolder<string, string>({
      mutationFn: async () => ({ data: "ok" }),
      optimistic: removeOptimistically,
      onSuccess: () => {
        throw new Error("toast failed");
      },
    });

    expect((await holder.mutate("a")).error).toEqual(
      expect.objectContaining({ message: "toast failed" }),
    );
    expect(ids(rows)).toEqual(["b"]);
  });

  it("a failing optimistic change is a mutation error without a request", async () => {
    let requested = false;
    const holder = new MutationHolder<void, string>({
      mutationFn: async () => {
        requested = true;

        return { data: "ok" };
      },
      optimistic: () => {
        throw new Error("no row");
      },
    });

    expect((await holder.mutate()).error).toEqual(
      expect.objectContaining({ message: "no row" }),
    );
    expect(requested).toBe(false);
  });

  it("keeps the change on cancel unless rollbackOnCancel is set", async () => {
    const { rows, removeOptimistically } = await setup();
    const kept = new MutationHolder<string, string>({
      mutationFn: manual().mutationFn,
      optimistic: removeOptimistically,
    });

    const first = kept.mutate("a");

    kept.cancel();
    expect((await first).isCanceled).toBe(true);
    expect(ids(rows)).toEqual(["b"]);

    const reverted = new MutationHolder<string, string>({
      mutationFn: manual().mutationFn,
      optimistic: removeOptimistically,
      rollbackOnCancel: true,
    });

    const second = reverted.mutate("b");

    expect(ids(rows)).toEqual([]);
    reverted.cancel();
    await second;
    expect(ids(rows)).toEqual(["b"]);
  });

  it("does not roll back a cancel after a successful response", async () => {
    const { rows, removeOptimistically } = await setup();
    let finishCallback: () => void = () => {};
    const holder = new MutationHolder<string, string>({
      mutationFn: async () => ({ data: "ok" }),
      optimistic: removeOptimistically,
      rollbackOnCancel: true,
      onSuccess: () =>
        new Promise<void>(resolve => {
          finishCallback = resolve;
        }),
    });

    const pending = holder.mutate("a");

    await flush();
    holder.cancel();
    finishCallback();

    expect((await pending).isCanceled).toBe(true);
    expect(ids(rows)).toEqual(["b"]);
  });

  it("does not roll back a cancel right after a successful response", async () => {
    const { rows, removeOptimistically } = await setup();
    const holder: MutationHolder<string, string> = new MutationHolder({
      mutationFn: () => {
        const response = Promise.resolve({ data: "ok" });

        // Отмена — после ответа, но до его обработки холдером.
        response.then(() => queueMicrotask(() => holder.cancel()));

        return response;
      },
      optimistic: removeOptimistically,
      rollbackOnCancel: true,
    });

    expect((await holder.mutate("a")).isCanceled).toBe(true);
    expect(ids(rows)).toEqual(["b"]);
  });

  it("rolls back parallel calls independently with per-item rollbacks", async () => {
    const { rows } = await setup();
    const { calls, mutationFn } = manual();
    const holder = new MutationHolder<IRow, string>({
      mutationFn,
      optimistic: next => {
        const prev = rows.get(next.id);

        rows.updateItem(next.id, next);

        return () => {
          if (prev) rows.updateItem(prev.id, prev);
        };
      },
    });

    const first = holder.mutate({ id: "a", title: "A2" });
    const second = holder.mutate({ id: "b", title: "B2" });

    calls[0]({ error: { message: "bad" } });
    calls[1]({ data: "ok" });
    await Promise.all([first, second]);

    expect(rows.items.map(row => row.title)).toEqual(["A", "B2"]);
  });

  it("a failing rollback is the mutation error", async () => {
    const failingRollback = () => () => {
      throw new Error("rollback failed");
    };
    const failed = new MutationHolder<void, string>({
      mutationFn: async () => ({ error: { message: "bad" } }),
      optimistic: failingRollback,
    });

    expect((await failed.mutate()).error).toEqual(
      expect.objectContaining({ message: "rollback failed" }),
    );

    const canceled = new MutationHolder<void, string>({
      mutationFn: manual().mutationFn,
      optimistic: failingRollback,
      rollbackOnCancel: true,
    });
    const pending = canceled.mutate();

    canceled.cancel();

    const result = await pending;

    expect(result.isCanceled).toBe(false);
    expect(result.error).toEqual(
      expect.objectContaining({ message: "rollback failed" }),
    );
    expect(canceled.status).toBe(RequestStatus.Error);
  });

  it("KeyedMutationHolder frees the key when a rollback fails", async () => {
    const holder = new KeyedMutationHolder<string, string>({
      keyOf: id => id,
      mutationFn: async () => ({ error: { message: "bad" } }),
      optimistic: () => () => {
        throw new Error("rollback failed");
      },
    });

    await holder.mutate("a");

    expect(holder.isLoading("a")).toBe(false);
    expect(holder.errorOf("a")).toEqual(
      expect.objectContaining({ message: "rollback failed" }),
    );
  });

  it("run() has no optimistic change", async () => {
    let calls = 0;
    const holder = new MutationHolder<void, string>({
      optimistic: () => {
        calls++;
      },
    });

    await holder.run(async () => ({ data: 1 }));
    expect(calls).toBe(0);
  });

  it("KeyedMutationHolder rolls back per key", async () => {
    const { rows, removeOptimistically } = await setup();
    const holder = new KeyedMutationHolder<string, string>({
      keyOf: id => id,
      mutationFn: async id =>
        id === "a" ? { error: { message: "bad" } } : { data: id },
      optimistic: removeOptimistically,
    });

    await holder.mutate("a");
    expect(ids(rows)).toEqual(["a", "b"]);
    expect(holder.errorOf("a")).toEqual({ message: "bad" });
  });
});

describe("mutation hooks: optimistic changes", () => {
  it("useMutation uses the optimistic change of the latest render", async () => {
    const applied: string[] = [];
    const mutationFn = async () => ({ data: "ok" });
    const hook = await renderHook(() =>
      useMutation<void, string>({
        mutationFn,
        optimistic: () => {
          applied.push("first");
        },
      }),
    );

    await hook.rerender(() =>
      useMutation<void, string>({
        mutationFn,
        optimistic: () => {
          applied.push("latest");
        },
      }),
    );
    await act(async () => {
      await hook.current.mutate();
    });

    expect(applied).toEqual(["latest"]);
  });

  it("useKeyedMutation reads rollbackOnCancel at creation", async () => {
    const { rows, removeOptimistically } = await setup();
    const hook = await renderHook(() =>
      useKeyedMutation<string, string>({
        keyOf: id => id,
        mutationFn: manual().mutationFn,
        optimistic: removeOptimistically,
        rollbackOnCancel: true,
      }),
    );

    let pending!: Promise<unknown>;

    await act(async () => {
      pending = hook.current.mutate("a");
    });
    expect(ids(rows)).toEqual(["b"]);

    await act(async () => {
      hook.current.cancel("a");
      await pending;
    });
    expect(ids(rows)).toEqual(["a", "b"]);
  });
});
