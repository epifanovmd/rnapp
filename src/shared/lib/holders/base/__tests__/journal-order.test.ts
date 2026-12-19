import { flush } from "../../__tests__/holder-test-utils";
import { setup, window } from "../../cursor/__tests__/cursor-test-utils";
import { FeedHolder } from "../../feed/feed-holder";

const feedOf = (pages: Record<string, string[]>) =>
  new FeedHolder<string, string>({
    keyExtractor: value => value,
    queryFn: async ({ cursor }, args) => ({
      data: {
        items: pages[cursor ?? args] ?? [],
        nextCursor: cursor ? null : "next",
      },
    }),
  });

describe("one journal in event order (final-4)", () => {
  it("an insert belongs to the args it was made for (4.1)", async () => {
    const canceled = setup().holder;

    canceled.setItems("A", [], false, false);
    canceled.refresh();
    canceled.receive("1");
    canceled.load("B");
    canceled.receive("2");
    canceled.cancel();
    expect(canceled.args).toBe("A");
    expect(canceled.items).toEqual(["1"]);

    const { holder, query } = setup();

    holder.setItems("A", [], false, false);
    holder.refresh();
    holder.receive("1");
    holder.load("B");
    holder.receive("2");
    query.calls[1].resolve(window([]));
    await flush();
    expect(holder.args).toBe("B");
    expect(holder.items).toEqual(["2"]);
  });

  it("a canceled refresh replays every change since the snapshot (4.3)", async () => {
    const feed = feedOf({ A: ["b", "a"] });

    await feed.load("A");
    feed.refresh();
    feed.prependItem("c");
    feed.removeItem("b");
    feed.prependItem("b");
    feed.cancel();

    expect(feed.items).toEqual(["b", "c", "a"]);
  });

  it("an insert after a removal of the same key survives loadNewer (4.5)", async () => {
    const { holder, query } = setup();

    holder.setItems("A", ["1"], false, true);
    holder.loadNewer();
    holder.receive("3");
    holder.removeItem("3");
    holder.receive("3");
    query.calls[0].resolve(window(["2"]));
    await flush();

    expect(holder.items).toEqual(["3", "2", "1"]);
  });

  it("an insert after a removal of the same key survives loadMore (4.5)", async () => {
    const feed = feedOf({ A: ["2"], next: ["1"] });

    await feed.load("A");

    const paging = feed.loadMore();

    feed.removeItem("1");
    feed.prependItem("1");
    await paging;

    expect(feed.items).toEqual(["1", "2"]);
  });

  it("a manual write keeps the events before it for the response", async () => {
    const { holder, query } = setup();

    holder.load("A");
    holder.receive("14");
    holder.setItems("A", ["12"], true, true);
    // Ответ собран до события.
    query.calls[0].resolve(window(["13", "12", "11"], true, false));
    await flush();

    expect(holder.items).toEqual(["14", "13", "12", "11"]);
  });

  it("a snapshot is not a server page: a key found in it cuts nothing", () => {
    const { holder } = setup();

    holder.setItems("A", ["5"], false, false);
    holder.load("B");
    holder.load("A");
    holder.receive("6");
    holder.receive("5");
    holder.cancel();

    expect(holder.items).toEqual(["6", "5"]);
  });

  it("a snapshot replays only the changes after it", async () => {
    const feed = feedOf({ A: ["a", "b"] });

    await feed.load("A");
    feed.loadMore();
    feed.appendItem("y");
    feed.refresh();
    feed.prependItem("z");
    feed.cancel();

    expect(feed.items).toEqual(["z", "a", "b", "y"]);
  });

  it("a cancel returns to a manual write without the events before it", () => {
    const { holder } = setup();

    holder.load("A");
    holder.receive("9");
    holder.setItems("A", ["5"], false, false);
    holder.cancel();

    expect(holder.items).toEqual(["5"]);
  });

  it("an update after a removal does not bring the row back", async () => {
    const feed = feedOf({ A: ["a", "b"] });

    await feed.load("A");

    const refreshing = feed.refresh();

    feed.removeItem("a");
    feed.updateItem("a", "a");
    await refreshing;

    expect(feed.items).toEqual(["b"]);
  });

  it("an error of other args keeps the inserts made for them (4.6)", async () => {
    const feed = new FeedHolder<string, string>({
      keyExtractor: value => value,
      queryFn: async (_, args) =>
        args === "B"
          ? { error: { message: "fail" } }
          : { data: { items: ["A1"], nextCursor: null } },
    });

    await feed.load("A");

    const loading = feed.load("B");

    feed.prependItem("B2");
    await loading;

    expect(feed.args).toBe("B");
    expect(feed.isError).toBe(true);
    expect(feed.items).toEqual(["B2"]);
  });
});

describe("cursor window edges and repeated events (final-5)", () => {
  it("paging without an anchor applies the response as a whole window (4.1)", async () => {
    const newer = setup();

    newer.holder.setItems("A", ["1"], false, true);
    newer.holder.removeItem("1");
    newer.holder.loadNewer();
    expect(newer.requestOf(0).after).toBeUndefined();
    newer.query.calls[0].resolve(window(["6", "5"], true, false));
    await flush();
    expect(newer.holder.items).toEqual(["6", "5"]);
    expect(newer.holder.canLoadMore).toBe(true);
    expect(newer.holder.canLoadNewer).toBe(false);

    const older = setup();

    older.holder.setItems("A", ["9"], true, false);
    older.holder.removeItem("9");
    older.holder.loadMore();
    expect(older.requestOf(0).before).toBeUndefined();
    older.query.calls[0].resolve(window(["8", "7"], true, false));
    await flush();
    expect(older.holder.items).toEqual(["8", "7"]);
    expect(older.holder.canLoadMore).toBe(true);
  });

  it("a repeated delivery keeps the place of the first one (4.2)", async () => {
    const { holder, query } = setup();

    holder.setItems("A", ["1"], false, true);
    holder.loadNewer();
    holder.receive("2");
    holder.receive("3");
    holder.receive("2");
    // Ответ собран до события 3.
    query.calls[0].resolve(window(["2"], true, false));
    await flush();

    expect(holder.items).toEqual(["3", "2", "1"]);
  });

  it("an event inside a detached window stays in it (4.3)", async () => {
    const { holder, query } = setup();

    holder.setItems("A", ["1"], false, true);
    holder.loadNewer();
    holder.removeItem("2");
    holder.receive("2");
    query.calls[0].resolve(window(["3", "2"], false, true));
    await flush();
    expect(holder.items).toEqual(["3", "2", "1"]);

    holder.receive("9");
    holder.receive("2");
    expect(holder.items).toEqual(["3", "2", "1"]);
  });

  it("an event outside the window edges is not shown with a gap", () => {
    const { holder } = setup();

    holder.setItems("A", ["5", "4"], true, false);
    holder.receive("2");
    holder.receive("9");

    // Старше конца окна (дальше — `loadMore`) — не показывается.
    expect(holder.items).toEqual(["9", "5", "4"]);
  });

  it("a repeated delivery of an older message does not cut a newer event", async () => {
    const { holder, query } = setup();

    holder.load("A");
    holder.receive("13");
    holder.receive("11");
    // Ответ собран до события 13.
    query.calls[0].resolve(window(["12", "11", "10"], true, false));
    await flush();

    expect(holder.items).toEqual(["13", "12", "11", "10"]);
  });

  it("an error of other args keeps their events from before a manual write (4.4)", async () => {
    const { holder, query } = setup();

    holder.load("A");
    holder.receive("9");
    holder.load("B");
    holder.setItems("B", ["5"], false, false);
    holder.load("A");
    query.calls[2].resolve({ error: { message: "fail" } });
    await flush();

    expect(holder.args).toBe("A");
    expect(holder.items).toEqual(["9"]);
  });
});

describe("restored messages on the edges of a response (final-6)", () => {
  const restoreDuringNavigation = async (
    response: string[],
    restored: string[],
  ) => {
    const { holder, query } = setup();

    holder.setItems("A", ["9", "8"], true, false);

    const found = holder.navigateTo(response[response.length - 1]);

    restored.forEach(key => {
      holder.removeItem(key);
      holder.receive(key);
    });
    query.calls[0].resolve(window(response, true, true));

    return { found: await found, items: holder.items };
  };

  it("keeps a restored message on the lower edge (4.2)", async () => {
    expect(await restoreDuringNavigation(["3", "2"], ["2"])).toEqual({
      found: true,
      items: ["3", "2"],
    });
  });

  it("keeps a restored message on the upper edge", async () => {
    expect(await restoreDuringNavigation(["3", "2"], ["3"])).toEqual({
      found: true,
      items: ["3", "2"],
    });
  });

  it("keeps restored messages on both edges and in a one-row window", async () => {
    expect(await restoreDuringNavigation(["3", "2"], ["3", "2"])).toEqual({
      found: true,
      items: ["3", "2"],
    });
    expect(await restoreDuringNavigation(["2"], ["2"])).toEqual({
      found: true,
      items: ["2"],
    });
  });
});

describe("navigation to a shown message (final-7)", () => {
  it("is immediate after an error of a load that kept an event", async () => {
    const { holder, query } = setup();

    holder.load("B");
    holder.receive("12");
    query.calls[0].resolve({ error: { message: "fail" } });
    await flush();
    expect(holder.items).toEqual(["12"]);

    const found = holder.navigateTo("12");

    expect(query.calls).toHaveLength(1);
    expect(await found).toBe(true);
  });
});
