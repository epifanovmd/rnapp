import { controlledQuery } from "./holder-test-utils";

describe("controlledQuery", () => {
  it("takes the only request context and refuses an ambiguous call (4.13)", () => {
    const query = controlledQuery<string>();
    const signal = new AbortController().signal;

    query.fn({ signal: "not a signal" }, { signal });
    expect(query.calls[0].signal).toBe(signal);

    expect(() =>
      query.fn(
        { signal: new AbortController().signal },
        { signal: new AbortController().signal },
      ),
    ).toThrow("expected one request context, got 2");
    expect(() => query.fn("args")).toThrow("got 0");
  });
});
