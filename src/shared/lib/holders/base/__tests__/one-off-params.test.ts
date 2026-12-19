import {
  controlledQuery,
  flush,
  item,
  type TestItem,
} from "../../__tests__/holder-test-utils";
import { CollectionHolder } from "../../collection/collection-holder";
import { EntityHolder } from "../../entity/entity-holder";

describe("one-off requests and manual data keep the shown parameters", () => {
  it("fromApi after a superseded load works with the args of the shown data", async () => {
    const query = controlledQuery<string>();
    const entity = new EntityHolder<string, string>({ queryFn: query.fn });

    entity.load("A");
    query.calls[0].resolve({ data: "A" });
    await flush();
    entity.load("B");
    await entity.fromApi(async () => ({ error: { message: "x" } }));

    expect(entity.args).toBe("A");
    expect(entity.data).toBe("A");

    const listQuery = controlledQuery<TestItem[]>();
    const list = new CollectionHolder<TestItem, string>({
      queryFn: listQuery.fn,
    });

    list.load("A");
    listQuery.calls[0].resolve({ data: [item(1)] });
    await flush();
    list.load("B");
    await list.fromApi(async () => ({ error: { message: "x" } }));

    expect(list.args).toBe("A");
    expect(list.items).toEqual([item(1)]);
  });

  it("manual data belongs to the current args", async () => {
    const query = controlledQuery<string>();
    const entity = new EntityHolder<string, string>({ queryFn: query.fn });

    entity.load("A");
    query.calls[0].resolve({ data: "A" });
    await flush();
    entity.load("B");
    entity.setData("manual");
    entity.refresh();
    query.calls[2].resolve({ error: { message: "x" } });
    await flush();

    expect(entity.data).toBe("manual");

    const listQuery = controlledQuery<TestItem[]>();
    const list = new CollectionHolder<TestItem, string>({
      queryFn: listQuery.fn,
    });

    list.load("A");
    listQuery.calls[0].resolve({ data: [item(1)] });
    await flush();
    list.load("B");
    list.setItems([item(2)]);
    list.refresh();
    listQuery.calls[2].resolve({ error: { message: "x" } });
    await flush();

    expect(list.items).toEqual([item(2)]);
  });
});
