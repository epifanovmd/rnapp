import { isObservable, reaction } from "mobx";

import { CollectionHolder } from "../../collection/collection-holder";
import { CursorHolder } from "../../cursor/cursor-holder";
import { InfiniteHolder } from "../../infinite/infinite-holder";
import { PagedHolder } from "../../paged/paged-holder";

interface Dto {
  id: string;
  rank: number;
  tags: string[];
  meta: { title: string };
}

const dto = (rank: number): Dto => ({
  id: String(rank),
  rank,
  tags: ["a"],
  meta: { title: `t-${rank}` },
});

const keyExtractor = (value: Dto) => value.id;

/** Число срабатываний реакции на смену массива. */
const trackItems = (source: () => readonly Dto[]) => {
  let calls = 0;
  const dispose = reaction(source, () => {
    calls++;
  });

  return {
    get calls() {
      return calls;
    },
    dispose,
  };
};

const expectPlain = (items: readonly Dto[]) => {
  expect(isObservable(items[0])).toBe(false);
  expect(isObservable(items[0].tags)).toBe(false);
  expect(isObservable(items[0].meta)).toBe(false);
};

describe("list holders keep DTOs plain", () => {
  it("CollectionHolder stores items by reference and notifies only on change", () => {
    const holder = new CollectionHolder<Dto>({ keyExtractor });
    const tracker = trackItems(() => holder.items);
    const items = [dto(1), dto(2)];

    holder.setItems(items);
    expect(holder.items).toBe(items);
    expectPlain(holder.items);

    holder.updateItem("1", dto(10));
    holder.upsertItem("3", dto(3));
    holder.appendItem(dto(4));
    holder.prependItem(dto(0));
    holder.updateItems(value => (value.id === "2" ? dto(20) : value));
    holder.removeItem("0");

    holder.updateItem("missing", dto(99));
    holder.removeItem("missing");
    holder.updateItems(value => value);

    expectPlain(holder.items);
    expect(tracker.calls).toBe(7);
    tracker.dispose();
  });

  it("paged and infinite holders keep items plain", async () => {
    const paged = new PagedHolder<Dto>({ keyExtractor });
    const infinite = new InfiniteHolder<Dto>({
      keyExtractor,
      pageSize: 1,
      queryFn: async ({ offset }) => ({ data: { items: [dto(offset + 1)] } }),
    });
    const tracker = trackItems(() => infinite.items);

    paged.setItems([dto(1)], 1);
    await infinite.load();
    await infinite.loadMore();

    expectPlain(paged.items);
    expectPlain(infinite.items);
    expect(tracker.calls).toBe(2);
    tracker.dispose();
  });

  it("CursorHolder keeps windows plain and replaces the array", async () => {
    const holder = new CursorHolder<Dto>({
      keyExtractor,
      sort: (left, right) => right.rank - left.rank,
      queryFn: async ({ before, after }) => ({
        data: {
          items: before ? [dto(1)] : after ? [dto(4)] : [dto(3), dto(2)],
          hasMore: !before,
          hasNewer: !after,
        },
      }),
    });
    const tracker = trackItems(() => holder.items);

    await holder.load("chat");
    await holder.loadMore();
    await holder.loadNewer();
    holder.receive(dto(5));

    expectPlain(holder.items);
    // Окно догнало начало ленты — событие 5 встаёт первым.
    expect(holder.items.map(value => value.rank)).toEqual([5, 4, 3, 2, 1]);
    expect(tracker.calls).toBe(4);
    tracker.dispose();
  });
});
