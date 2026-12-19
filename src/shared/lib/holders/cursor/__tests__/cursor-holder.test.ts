import { when } from "mobx";

import { flush } from "../../__tests__/holder-test-utils";
import { HolderStatus } from "../../holder.types";
import { CursorHolder } from "../cursor-holder";
import { keyExtractor, setup, sort, window } from "./cursor-test-utils";

describe("CursorHolder", () => {
  it("loads the latest window and pages in both directions", async () => {
    const { holder, query, requestOf } = setup();

    holder.load("chat");
    expect(holder.isLoading).toBe(true);
    expect(requestOf(0)).toEqual(
      expect.objectContaining({ key: "chat", limit: 3 }),
    );
    query.calls[0].resolve(window(["5", "4", "3"], true, true));
    await flush();

    expect(holder.items).toEqual(["5", "4", "3"]);
    expect(holder.newestKey).toBe("5");
    expect(holder.oldestKey).toBe("3");
    expect(holder.canLoadMore).toBe(true);
    expect(holder.canLoadNewer).toBe(true);

    holder.loadMore();
    expect(requestOf(1)).toEqual(
      expect.objectContaining({ before: "3", limit: 2 }),
    );
    // Одновременно идёт один запрос: другое направление ждёт.
    expect(holder.canLoadNewer).toBe(false);
    expect((await holder.loadNewer()).isCanceled).toBe(true);
    query.calls[1].resolve(window(["2", "1"], false, true));
    await flush();
    expect(holder.items).toEqual(["5", "4", "3", "2", "1"]);
    expect(holder.hasMore).toBe(false);

    holder.loadNewer();
    expect(holder.isLoadingNewer).toBe(true);
    expect(requestOf(2)).toEqual(expect.objectContaining({ after: "5" }));
    query.calls[2].resolve(window(["7", "6"], false, false));
    await flush();
    expect(holder.items).toEqual(["7", "6", "5", "4", "3", "2", "1"]);
    expect(holder.hasNewer).toBe(false);
    expect(holder.loadNewerStatus).toBe("success");
  });

  it("treats an empty response as an empty window, not an endless load (№7)", async () => {
    const holder = new CursorHolder<string>({
      keyExtractor,
      sort,
      queryFn: async () => ({ data: null }),
    });

    await holder.load("chat");

    expect(holder.status).toBe(HolderStatus.Success);
    expect(holder.isBusy).toBe(false);
    expect(holder.items).toEqual([]);

    await holder.loadNewer();
    expect(holder.loadNewerStatus).toBe("idle");
  });

  it("cancel() stops the first window like any holder (№8)", async () => {
    const { holder, query } = setup();

    const pending = holder.load("chat");

    holder.cancel();
    query.calls[0].resolve(window(["1"]));

    expect((await pending).isCanceled).toBe(true);
    expect(holder.status).toBe(HolderStatus.Idle);
    expect(holder.items).toEqual([]);
  });

  it("reset() from a reaction is not overwritten by the response (№2)", async () => {
    const holder = new CursorHolder<string>({
      keyExtractor,
      sort,
      queryFn: async () => window(["1"]),
    });
    const dispose = when(
      () => holder.isLoading,
      () => holder.reset(),
    );

    await holder.load("chat");
    await flush();

    expect(holder.status).toBe(HolderStatus.Idle);
    expect(holder.items).toEqual([]);
    dispose();
  });

  it("the latest navigation wins (№3)", async () => {
    const { holder, query } = setup();

    holder.load("chat");
    query.calls[0].resolve(window(["9", "8"], true, true));
    await flush();

    const old = holder.navigateTo("12");
    const latest = holder.navigateTo("1");

    query.calls[2].resolve(window(["2", "1"]));
    query.calls[1].resolve(window(["12"]));

    expect(await old).toBe(false);
    expect(await latest).toBe(true);
    expect(holder.items).toEqual(["2", "1"]);
  });

  it("navigateTo: known item at once, otherwise a window around it", async () => {
    const { holder, query, requestOf } = setup();

    expect(await holder.navigateTo("1")).toBe(false);

    holder.load("chat");
    query.calls[0].resolve(window(["5", "4", "3"], true));
    await flush();

    expect(await holder.navigateTo("4")).toBe(true);

    const found = holder.navigateTo("20");

    expect(requestOf(1)).toEqual(expect.objectContaining({ around: "20" }));
    expect(holder.isRefreshing).toBe(true);
    query.calls[1].resolve(window(["21", "20", "19"], true, true));
    expect(await found).toBe(true);
    expect(holder.items).toEqual(["21", "20", "19"]);

    const missing = holder.navigateTo("99");

    query.calls[2].resolve(window(["5", "4"]));
    expect(await missing).toBe(false);
  });

  it("receive(): updates known, skips when detached, adds to the newest window", async () => {
    const { holder, query } = setup();

    holder.load("chat");
    query.calls[0].resolve(window(["5", "4"]));
    await flush();

    holder.receive("9");
    holder.receive("5");
    expect(holder.items).toEqual(["9", "5", "4"]);

    holder.setItems("chat", ["5"], false, true);
    holder.receive("10");
    expect(holder.items).toEqual(["5"]);
  });

  it("reports a missing queryFn as an error and uses default sizes", async () => {
    const holder = new CursorHolder<string>({ keyExtractor, sort });

    expect(holder.limit).toBe(50);
    expect(holder.pageLimit).toBe(30);
    expect((await holder.load("chat")).error?.message).toContain("queryFn");
  });

  it("edge windows: empty keys, null pages, cursorless newer", async () => {
    const { holder, query, requestOf } = setup();

    expect(holder.newestKey).toBeNull();
    expect(holder.oldestKey).toBeNull();
    expect((await holder.loadNewer()).isCanceled).toBe(true);

    holder.setItems("chat", [], true, true);
    holder.loadNewer();
    expect(requestOf(0).after).toBeUndefined();
    query.calls[0].resolve({ data: null });
    await flush();
    // Без опорного ключа ответ — окно целиком: `null` — пустая лента.
    expect(holder.hasNewer).toBe(false);
    expect(holder.hasMore).toBe(false);

    holder.setItems("chat", [], true, true);
    holder.loadMore();
    expect(requestOf(1)).toEqual(
      expect.objectContaining({ key: "chat", before: undefined }),
    );
    query.calls[1].resolve({ data: null });
    await flush();
    expect(holder.hasMore).toBe(false);
    expect(holder.hasNewer).toBe(false);
  });

  it("loadNewer: an error keeps the window; a cancel returns to idle", async () => {
    const { holder, query } = setup();

    holder.setItems("chat", ["5"], false, true);
    holder.loadNewer();
    query.calls[0].resolve({ error: { message: "fail" } });
    await flush();
    expect(holder.isLoadNewerError).toBe(true);
    expect(holder.loadNewerError?.message).toBe("fail");
    expect(holder.items).toEqual(["5"]);

    holder.loadNewer();
    holder.cancel();
    expect(holder.loadNewerStatus).toBe("idle");
  });

  it("reset() clears the window, its key and both directions", async () => {
    const { holder, query } = setup();

    holder.load("chat");
    query.calls[0].resolve(window(["2"], true, true));
    await flush();
    holder.reset();

    expect(holder.items).toEqual([]);
    expect(holder.args).toBeUndefined();
    expect(holder.hasMore).toBe(false);
    expect(holder.hasNewer).toBe(false);
    expect(await holder.navigateTo("2")).toBe(false);
  });

  it("each direction keeps its own state: cancelling one keeps the other's error", async () => {
    const { holder, query } = setup();

    holder.load("chat");
    query.calls[0].resolve(window(["5", "4", "3"], true, true));
    await flush();

    holder.loadNewer();
    query.calls[1].resolve({ error: { message: "newer failed" } });
    await flush();
    expect(holder.isLoadNewerError).toBe(true);

    holder.loadMore();
    expect(holder.isLoadingMore).toBe(true);
    holder.cancel();

    expect(holder.loadMoreStatus).toBe("idle");
    expect(holder.isLoadNewerError).toBe(true);
    expect(holder.loadNewerError).toEqual({ message: "newer failed" });

    // Новое окно сбрасывает оба направления.
    holder.refresh();
    expect(holder.loadNewerStatus).toBe("idle");
    expect(holder.loadNewerError).toBeNull();
  });
});
