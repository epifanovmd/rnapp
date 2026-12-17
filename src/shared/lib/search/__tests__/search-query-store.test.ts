import { createSearchQueryStore } from "../search-query-store";

describe("createSearchQueryStore", () => {
  it("хранит начальное и новое значение", () => {
    const store = createSearchQueryStore("ан");

    expect(store.get()).toBe("ан");
    store.set("анна");
    expect(store.get()).toBe("анна");
  });

  it("будит подписчиков только при изменении", () => {
    const store = createSearchQueryStore();
    const listener = jest.fn();

    store.subscribe(listener);
    store.set("а");
    store.set("а");
    store.set("");

    expect(listener).toHaveBeenCalledTimes(2);
  });

  it("отписка снимает подписчика", () => {
    const store = createSearchQueryStore();
    const listener = jest.fn();
    const unsubscribe = store.subscribe(listener);

    unsubscribe();
    store.set("а");

    expect(listener).not.toHaveBeenCalled();
  });
});
