import { flush } from "../../__tests__/holder-test-utils";
import { HolderStatus } from "../../holder.types";
import { setup, window } from "./cursor-test-utils";

describe("CursorHolder window, key and events", () => {
  it("an event during a window around an old message waits for loadNewer (final-3 4.1)", async () => {
    const { holder, query, requestOf } = setup();

    holder.setItems("A", ["5", "4"], true, false);

    const found = holder.navigateTo("2");

    holder.receive("6");
    query.calls[0].resolve(window(["2", "1"], false, true));
    expect(await found).toBe(true);

    // Окно отстало от начала: событие не закрывает разрыв 3…5.
    expect(holder.items).toEqual(["2", "1"]);
    holder.loadNewer();
    expect(requestOf(1).after).toBe("2");
    query.calls[1].resolve(window(["6", "5", "4", "3"], false, false));
    await flush();
    expect(holder.items).toEqual(["6", "5", "4", "3", "2", "1"]);
  });

  it("an event during the latest window joins the response", async () => {
    const { holder, query } = setup();

    holder.load("A");
    holder.receive("9");
    query.calls[0].resolve(window(["5", "4"], true, false));
    await flush();

    expect(holder.items).toEqual(["9", "5", "4"]);
  });

  it("a canceled key switch returns the previous window", async () => {
    const { holder, query } = setup();

    holder.load("A");
    query.calls[0].resolve(window(["2", "1"], true, true));
    await flush();

    holder.load("B");
    expect(holder.items).toEqual([]);
    holder.receive("30");
    holder.cancel();

    expect(holder.args).toBe("A");
    expect(holder.items).toEqual(["2", "1"]);
    expect(holder.hasMore).toBe(true);
    expect(holder.hasNewer).toBe(true);
  });

  it("an error of a key switch leaves no foreign window; of the same key keeps it", async () => {
    const { holder, query } = setup();

    holder.load("A");
    query.calls[0].resolve(window(["2", "1"], true));
    await flush();

    holder.refresh();
    query.calls[1].resolve({ error: { message: "fail" } });
    await flush();
    expect(holder.items).toEqual(["2", "1"]);
    expect(holder.hasMore).toBe(true);

    holder.load("B");
    query.calls[2].resolve({ error: { message: "fail" } });
    await flush();
    expect(holder.isError).toBe(true);
    expect(holder.items).toEqual([]);
    expect(holder.hasMore).toBe(false);
  });

  it("a manual window during loading survives the cancel (final-2 4.5)", async () => {
    const { holder } = setup();

    holder.load("A");
    holder.setItems("A", ["9"], false, false);
    expect(holder.isLoading).toBe(true);
    holder.cancel();

    expect(holder.args).toBe("A");
    expect(holder.status).toBe(HolderStatus.Success);
    expect(holder.items).toEqual(["9"]);
  });

  it("a manual window of another key or over paging cancels the request", async () => {
    const { holder, query } = setup();

    holder.load("B");
    holder.setItems("C", ["30"], false, false);
    expect(query.calls[0].signal.aborted).toBe(true);
    expect(holder.isBusy).toBe(false);
    expect(holder.args).toBe("C");

    holder.loadMore();
    holder.setItems("C", ["31"], true, true);
    holder.loadNewer();
    holder.setItems("C", ["32"], true, false);
    expect(query.calls.every(call => call.signal.aborted)).toBe(true);
    expect(holder.isLoadingNewer).toBe(false);
    expect(holder.items).toEqual(["32"]);
  });

  it("a manual window during loading of its key is replaced by the response", async () => {
    const { holder, query } = setup();

    holder.load("A");
    holder.setItems("A", ["9"], false, false);
    holder.receive("10");
    query.calls[0].resolve(window(["2", "1"]));
    await flush();

    expect(holder.items).toEqual(["10", "2", "1"]);
  });

  it("navigateTo checks the window of its own key (final-2 4.9)", async () => {
    const { holder, query, requestOf } = setup();

    holder.load("A");
    query.calls[0].resolve(window(["1"]));
    await flush();

    holder.load("B");

    const found = holder.navigateTo("1");

    expect(requestOf(2)).toEqual(
      expect.objectContaining({ key: "B", around: "1" }),
    );
    query.calls[2].resolve(window([]));
    expect(await found).toBe(false);
    expect(holder.args).toBe("B");
  });

  it("a canceled refresh of the same key keeps the received item (final-2 4.11)", async () => {
    const { holder, query } = setup();

    holder.load("A");
    query.calls[0].resolve(window(["1"]));
    await flush();

    holder.refresh();
    holder.receive("2");
    holder.cancel();

    expect(holder.items).toEqual(["2", "1"]);
  });

  it("paging a manual window sends its key (final-2 4.12)", async () => {
    const { holder, requestOf } = setup();

    holder.setItems("X", ["5"], true, true);
    holder.loadNewer();
    expect(requestOf(0)).toEqual(
      expect.objectContaining({ key: "X", after: "5" }),
    );
  });

  it("a removal of a message not shown yet during paging applies to the page", async () => {
    const { holder, query } = setup();

    holder.setItems("A", ["5"], true, true);
    holder.loadMore();
    holder.removeItem("4");
    query.calls[0].resolve(window(["4", "3"], false));
    await flush();
    expect(holder.items).toEqual(["5", "3"]);

    holder.loadNewer();
    holder.updateItem("7", "7");
    holder.removeItem("6");
    query.calls[1].resolve(window(["7", "6"], false, false));
    await flush();
    expect(holder.items).toEqual(["7", "5", "3"]);
  });

  it("an event for a detached window during loadNewer joins a response that reaches the start", async () => {
    const { holder, query } = setup();

    holder.setItems("A", ["2", "1"], false, true);
    holder.loadNewer();
    holder.receive("9");
    expect(holder.items).toEqual(["2", "1"]);
    // Ответ собран до события, но уже у начала ленты.
    query.calls[0].resolve(window(["4", "3"], false, false));
    await flush();
    expect(holder.items).toEqual(["9", "4", "3", "2", "1"]);

    holder.setItems("A", ["2", "1"], false, true);
    holder.loadNewer();
    holder.receive("9");
    query.calls[1].resolve(window(["4", "3"], false, true));
    await flush();
    expect(holder.items).toEqual(["4", "3", "2", "1"]);
  });

  it("an event for a detached window during the latest load joins the response", async () => {
    const { holder, query } = setup();

    holder.setItems("A", ["2", "1"], false, true);
    holder.load("A");
    holder.receive("9");
    query.calls[0].resolve(window(["4", "3"], true, false));
    await flush();

    expect(holder.items).toEqual(["9", "4", "3"]);
  });
});
