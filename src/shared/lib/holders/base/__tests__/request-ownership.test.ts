import { controlledQuery, flush } from "../../__tests__/holder-test-utils";
import { CollectionHolder } from "../../collection/collection-holder";
import { EntityHolder } from "../../entity/entity-holder";
import { FeedHolder } from "../../feed/feed-holder";
import { HolderStatus } from "../../holder.types";

describe("request ownership", () => {
  it("a request started from the abort of the previous one stays the latest", async () => {
    const signals: Record<string, AbortSignal> = {};
    const holder: EntityHolder<string, string> = new EntityHolder<
      string,
      string
    >({
      queryFn: async (value, { signal }) => {
        signals[value] = signal;
        if (value === "A") {
          signal.addEventListener("abort", () => {
            holder.load("C");
          });
        }

        return { data: value };
      },
    });

    holder.load("A");
    await holder.load("B");
    await flush();

    expect(holder.args).toBe("C");
    expect(holder.data).toBe("C");
    // B вытеснен ещё до отправки — запрос с B не ушёл.
    expect(signals.B).toBeUndefined();
  });

  it("cancel() does not restore over a request started from its abort", async () => {
    const query = controlledQuery<string>();
    let restart = true;
    const holder: EntityHolder<string> = new EntityHolder<string>({
      queryFn: (...args) => {
        const pending = query.fn(...args);
        const { signal } = query.calls[query.calls.length - 1];

        signal.addEventListener("abort", () => {
          if (restart) {
            restart = false;
            holder.load();
          }
        });

        return pending;
      },
    });

    holder.load();
    holder.cancel();

    expect(holder.isLoading).toBe(true);
    expect(query.calls).toHaveLength(2);
    query.calls[1].resolve({ data: "fresh" });
    await flush();
    expect(holder.data).toBe("fresh");
  });

  it("manual data during a request keeps the holder busy", async () => {
    const query = controlledQuery<string>();
    const holder = new EntityHolder<string>({ queryFn: query.fn });

    holder.load();
    holder.setData("manual");

    expect(holder.isLoading).toBe(true);
    expect(holder.data).toBe("manual");

    holder.cancel();
    expect(holder.status).toBe(HolderStatus.Success);
    expect(holder.data).toBe("manual");

    const list = new CollectionHolder<number>({
      queryFn: controlledQuery<number[]>().fn,
    });

    list.load();
    list.setItems([1]);
    expect(list.isLoading).toBe(true);
    list.cancel();
    expect(list.isSuccess).toBe(true);
  });

  it("cancel() from the abort of a superseded load restores the shown list (final-3 4.3)", async () => {
    const errors: unknown[] = [];
    const feed: FeedHolder<string, string> = new FeedHolder<string, string>({
      keyExtractor: value => value,
      queryFn: async ({ signal }, query) => {
        if (query === "B")
          signal.addEventListener("abort", () => {
            try {
              feed.cancel();
            } catch (error) {
              errors.push(error);
            }
          });

        return { data: { items: [query], nextCursor: null } };
      },
    });

    await feed.load("A");
    feed.load("B");

    const result = await feed.load("C");

    expect(errors).toEqual([]);
    expect(result.isCanceled).toBe(true);
    expect(feed.args).toBe("A");
    expect(feed.items).toEqual(["A"]);
    expect(feed.status).toBe(HolderStatus.Success);
  });
});
