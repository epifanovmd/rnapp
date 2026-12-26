import { appendPinDigit, removePinDigit } from "../pin-value";

describe("appendPinDigit", () => {
  it("дописывает цифру в конец", () => {
    expect(appendPinDigit("", "0", 4)).toBe("0");
    expect(appendPinDigit("12", "3", 4)).toBe("123");
  });

  it("полный код не меняет", () => {
    expect(appendPinDigit("1234", "5", 4)).toBe("1234");
  });
});

describe("removePinDigit", () => {
  it("стирает последнюю цифру", () => {
    expect(removePinDigit("123")).toBe("12");
  });

  it("пустой код остаётся пустым", () => {
    expect(removePinDigit("")).toBe("");
  });
});
