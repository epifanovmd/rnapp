import "../../__tests__/react-test-setup";

import { act } from "react-test-renderer";

import { controlledQuery, flush } from "../../__tests__/holder-test-utils";
import { renderHook } from "../../__tests__/hook-probe";
import { type RefetchTrigger } from "../../holder.types";
import { type ICursorRequest, type ICursorWindow } from "../cursor.types";
import { useCursor } from "../use-cursor";

describe("useCursor", () => {
  it("loads the window of the watched key, refetches by trigger and cancels on unmount", async () => {
    let fire = () => {};
    const trigger: RefetchTrigger = callback => {
      fire = callback;

      return () => {};
    };
    const query = controlledQuery<ICursorWindow<string>>();
    const useChat = (key: string) =>
      useCursor<string>({
        queryFn: query.fn,
        keyExtractor: value => value,
        sort: (left, right) => Number(right) - Number(left),
        watch: [key],
        refetchOn: [trigger],
      });

    const hook = await renderHook(() => useChat("a"));

    expect((query.calls[0].args[0] as ICursorRequest).key).toBe("a");
    await act(async () => {
      query.calls[0].resolve({
        data: { items: ["1"], hasMore: false, hasNewer: false },
      });
      await flush();
    });
    expect(hook.current.items).toEqual(["1"]);

    act(() => {
      fire();
    });
    expect(hook.current.isRefreshing).toBe(true);

    await hook.rerender(() => useChat("b"));
    expect((query.calls[2].args[0] as ICursorRequest).key).toBe("b");

    await hook.unmount();
    expect(query.calls[2].signal.aborted).toBe(true);
  });
});
