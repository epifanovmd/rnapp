import { isCancelError, toHolderError } from "../holder.types";

describe("holder types", () => {
  it("detects cancel errors", () => {
    expect(isCancelError({ isCanceled: true })).toBe(true);
    expect(isCancelError({ isCanceled: false })).toBe(false);
    expect(isCancelError(null)).toBe(false);
    expect(isCancelError("canceled")).toBe(false);
  });

  it("converts thrown values to holder errors", () => {
    expect(toHolderError("boom")).toEqual({ message: "boom" });
    expect(toHolderError(new Error("fail"))).toEqual({
      message: "fail",
      status: undefined,
      code: undefined,
    });
    expect(
      toHolderError({ message: "api", status: 404, code: "NOT_FOUND" }),
    ).toEqual({ message: "api", status: 404, code: "NOT_FOUND" });
    expect(toHolderError({ message: "api", status: "x", code: 7 })).toEqual({
      message: "api",
      status: undefined,
      code: 7,
    });
    expect(toHolderError({ message: "api", code: {} })).toEqual({
      message: "api",
      status: undefined,
      code: undefined,
    });
    expect(toHolderError({ reason: 1 })).toEqual({
      message: "Unknown error",
      details: { reason: 1 },
    });
    expect(toHolderError(42)).toEqual({
      message: "Unknown error",
      details: 42,
    });
  });
});
