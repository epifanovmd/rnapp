import { reaction } from "mobx";

import {
  controlledQuery,
  flush,
  item,
  keyOf,
  type TestItem,
} from "../../__tests__/holder-test-utils";
import { testRuntime } from "../../__tests__/test-runtime";
import { CollectionHolder } from "../../collection/collection-holder";
import { CursorHolder } from "../../cursor/cursor-holder";
import { EntityHolder } from "../../entity/entity-holder";
import { FeedHolder } from "../../feed/feed-holder";
import { type ICursorPage } from "../../holder.types";
import { InfiniteHolder } from "../../infinite/infinite-holder";
import { PagedHolder } from "../../paged/paged-holder";
import { shareItems } from "../structural-sharing";

interface ICase {
  name: string;
  /** Холдер, чьи ответы — `pages` по порядку, и его перезагрузка. */
  create: (
    pages: TestItem[][],
    structuralSharing?: boolean,
  ) => { holder: { items: TestItem[] }; load: () => Promise<unknown> };
}

const byName = (value: { id: string }) => value.id;

const CASES: ICase[] = [
  {
    name: "CollectionHolder",
    create: (pages, structuralSharing) => {
      const holder = new CollectionHolder<TestItem>({
        keyExtractor: keyOf,
        structuralSharing,
        queryFn: async () => ({ data: pages.shift() }),
      });

      return { holder, load: () => holder.load() };
    },
  },
  {
    name: "PagedHolder",
    create: (pages, structuralSharing) => {
      const holder = new PagedHolder<TestItem>({
        keyExtractor: keyOf,
        structuralSharing,
        queryFn: async () => ({ data: { items: pages.shift()!, total: 10 } }),
      });

      return { holder, load: () => holder.load() };
    },
  },
  {
    name: "InfiniteHolder",
    create: (pages, structuralSharing) => {
      const holder = new InfiniteHolder<TestItem>({
        keyExtractor: keyOf,
        structuralSharing,
        queryFn: async () => ({ data: { items: pages.shift()! } }),
      });

      return { holder, load: () => holder.load() };
    },
  },
  {
    name: "FeedHolder",
    create: (pages, structuralSharing) => {
      const holder = new FeedHolder<TestItem>({
        keyExtractor: keyOf,
        structuralSharing,
        queryFn: async () => ({
          data: { items: pages.shift()!, nextCursor: null },
        }),
      });

      return { holder, load: () => holder.load() };
    },
  },
];

describe.each(CASES)("$name: неизменившиеся данные", ({ create }) => {
  it("тот же ответ — тот же список, наблюдатели не разбужены", async () => {
    const { holder, load } = create([
      [item(1), item(2)],
      [item(1), item(2)],
    ]);

    await load();
    const shown = holder.items;
    const onChange = testRuntime.fn();
    const dispose = reaction(() => holder.items, onChange);

    await load();

    expect(holder.items).toBe(shown);
    expect(onChange).not.toHaveBeenCalled();
    dispose();
  });

  it("изменилась одна строка — остальные прежние, даже на новых местах", async () => {
    const { holder, load } = create([
      [item(1), item(2)],
      [item(3), item(2), item(1, "new")],
    ]);

    await load();
    const [, second] = holder.items;

    await load();

    expect(holder.items.map(keyOf)).toEqual([3, 2, 1]);
    expect(holder.items[1]).toBe(second);
    expect(holder.items[2]).toEqual(item(1, "new"));
  });

  it("structuralSharing: false — данные ответа как есть", async () => {
    const { holder, load } = create([[item(1)], [item(1)]], false);

    await load();
    const shown = holder.items;

    await load();

    expect(holder.items).not.toBe(shown);
    expect(holder.items[0]).not.toBe(shown[0]);
  });
});

describe("CursorHolder: неизменившиеся данные", () => {
  interface IMessage {
    id: string;
    at: number;
  }

  it("перечитанное окно сохраняет ссылки", async () => {
    const holder = new CursorHolder<IMessage>({
      keyExtractor: byName,
      sort: (left, right) => right.at - left.at,
      queryFn: async () => ({
        data: {
          items: [
            { id: "b", at: 2 },
            { id: "a", at: 1 },
          ],
          hasMore: false,
          hasNewer: false,
        },
      }),
    });

    await holder.load("chat");
    const shown = holder.items;

    await holder.refresh();
    expect(holder.items).toBe(shown);

    holder.receive({ id: "a", at: 1 });
    expect(holder.items).toBe(shown);
  });
});

describe("EntityHolder: неизменившиеся данные", () => {
  const create = (structuralSharing?: boolean) =>
    new EntityHolder<TestItem>({
      structuralSharing,
      queryFn: async () => ({ data: item(1) }),
    });

  it("ответ, setData и updateData с теми же данными ссылку не меняют", async () => {
    const holder = create();

    await holder.load();
    const shown = holder.data;

    const result = await holder.refresh();

    expect(holder.data).toBe(shown);
    expect(result.data).toBe(shown);

    holder.setData(item(1));
    expect(holder.data).toBe(shown);

    holder.updateData(data => ({ ...data }));
    expect(holder.data).toBe(shown);

    holder.updateData(data => ({ ...data, name: "new" }));
    expect(holder.data).toEqual(item(1, "new"));
  });

  it("structuralSharing: false — данные ответа как есть", async () => {
    const holder = create(false);

    await holder.load();
    const shown = holder.data;

    await holder.refresh();
    expect(holder.data).not.toBe(shown);
  });
});

describe("локальные изменения", () => {
  it("updateItem с теми же данными список не меняет", async () => {
    const holder = new CollectionHolder<TestItem>({ keyExtractor: keyOf });

    holder.setItems([item(1), item(2)]);
    const shown = holder.items;

    holder.updateItem(1, item(1));
    expect(holder.items).toBe(shown);
  });

  it("событие с уже показанными данными защищает их от устаревшего ответа", async () => {
    const query = controlledQuery<ICursorPage<TestItem>>();
    const holder = new FeedHolder<TestItem>({
      queryFn: query.fn,
      keyExtractor: keyOf,
    });

    holder.load();
    query.calls[0].resolve({ data: { items: [item(1)], nextCursor: null } });
    await flush();

    // Сервер: item-1 → stale (ответ собран здесь) → снова item-1 (событие).
    holder.refresh();
    holder.updateItem(1, item(1));
    query.calls[1].resolve({
      data: { items: [item(1, "stale")], nextCursor: null },
    });
    await flush();

    expect(holder.items).toEqual([item(1)]);
  });
});

describe("shareItems", () => {
  it("без ключа — сравнение по месту", () => {
    const prev = [item(1), item(2)];
    const next = shareItems(prev, [item(1), item(3)]);

    expect(next[0]).toBe(prev[0]);
    expect(next[1]).toEqual(item(3));
    expect(shareItems(prev, [item(1), item(2)])).toBe(prev);
  });

  it("список стал короче или пустым", () => {
    const prev = [item(1), item(2)];

    expect(shareItems(prev, [item(1)], keyOf)).toEqual([item(1)]);
    expect(shareItems(prev, [], keyOf)).toEqual([]);

    const empty: TestItem[] = [];

    expect(shareItems(empty, [], keyOf)).toBe(empty);
  });
});
