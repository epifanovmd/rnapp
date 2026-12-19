import { deferred } from "../../__tests__/holder-test-utils";
import { type IApiResponse } from "../../holder.types";
import { KeyedMutationHolder } from "../keyed-mutation-holder";

const setup = () => {
  const requests = new Map<
    string,
    ReturnType<typeof deferred<IApiResponse<string>>>
  >();
  const holder = new KeyedMutationHolder<string, string>({
    keyOf: id => id,
    mutationFn: id => {
      const request = deferred<IApiResponse<string>>();

      requests.set(id, request);

      return request.promise;
    },
  });

  return { holder, requests };
};

describe("KeyedMutationHolder", () => {
  it("tracks loading per key and releases a key after success", async () => {
    const { holder, requests } = setup();

    const a = holder.mutate("a");
    const b = holder.mutate("b");

    expect(holder.isLoading("a")).toBe(true);
    expect(holder.isLoading("c")).toBe(false);
    expect(holder.pendingKeys).toEqual(["a", "b"]);
    expect(holder.isAnyLoading).toBe(true);

    requests.get("a")!.resolve({ data: "ok" });
    expect((await a).data).toBe("ok");
    expect(holder.isLoading("a")).toBe(false);
    expect(holder.pendingKeys).toEqual(["b"]);

    requests.get("b")!.resolve({ error: { message: "bad" } });
    await b;
    expect(holder.errorOf("b")).toEqual({ message: "bad" });
    expect(holder.errorOf("a")).toBeNull();
    expect(holder.isAnyLoading).toBe(false);

    holder.reset("b");
    expect(holder.errorOf("b")).toBeNull();
  });

  it("keeps a key busy while a newer call with it is running", async () => {
    const { holder, requests } = setup();

    const first = holder.mutate("a");
    const firstRequest = requests.get("a")!;
    const second = holder.mutate("a");

    firstRequest.resolve({ data: "first" });
    await first;
    expect(holder.isLoading("a")).toBe(true);

    requests.get("a")!.resolve({ data: "second" });
    await second;
    expect(holder.isLoading("a")).toBe(false);
  });

  it("does not release a key replaced while the call was running", async () => {
    const { holder, requests } = setup();

    const first = holder.mutate("a");

    holder.reset();
    const second = holder.mutate("a");

    requests.get("a")!.resolve({ data: "x" });
    await Promise.all([first, second]);
    expect(holder.isLoading("a")).toBe(false);
  });

  it("cancels by key and all at once", async () => {
    const { holder } = setup();

    const a = holder.mutate("a");
    const b = holder.mutate("b");

    holder.cancel("a");
    expect(holder.isLoading("a")).toBe(false);
    expect(holder.isLoading("b")).toBe(true);

    holder.cancel();
    expect(holder.isAnyLoading).toBe(false);
    expect((await a).isCanceled).toBe(true);
    expect((await b).isCanceled).toBe(true);
  });
});
