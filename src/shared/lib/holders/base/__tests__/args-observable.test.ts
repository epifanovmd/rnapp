import { autorun } from "mobx";

import { flush } from "../../__tests__/holder-test-utils";
import { CollectionHolder } from "../../collection/collection-holder";
import { EntityHolder } from "../../entity/entity-holder";
import { type IUseEntityOptions } from "../../entity/use-entity";
import { FeedHolder } from "../../feed/feed-holder";
import { PagedHolder } from "../../paged/paged-holder";

describe("args are observable", () => {
  it("reactions see args changes, including a restore on cancel", async () => {
    const holders = [
      new EntityHolder<string, string>({ queryFn: async a => ({ data: a }) }),
      new CollectionHolder<string, string>({
        queryFn: async a => ({ data: [a] }),
      }),
      new PagedHolder<string, string>({
        queryFn: async (_, a) => ({ data: { items: [a], total: 1 } }),
      }),
      new FeedHolder<string, string>({
        queryFn: async (_, a) => ({ data: { items: [a], nextCursor: null } }),
      }),
    ];

    for (const holder of holders) {
      await holder.load("A");

      const seen: unknown[] = [];
      const dispose = autorun(() => seen.push(holder.args));

      await holder.load("B");
      holder.load("C");
      holder.cancel();
      await flush();
      dispose();

      expect(seen).toEqual(["A", "B", "C", "B"]);
    }
  });

  it("autoLoad is allowed only for a request without args", () => {
    const withoutArgs: IUseEntityOptions<string> = { autoLoad: true };
    // @ts-expect-error запросу с аргументами нужен watch, а не autoLoad
    const withArgs: IUseEntityOptions<string, string> = { autoLoad: true };

    expect([withoutArgs, withArgs]).toHaveLength(2);
  });
});
