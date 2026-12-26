import { activeOtpCell, isOtpGroupStart, parseOtpValue } from "../otp-value";

describe("parseOtpValue", () => {
  it("оставляет только цифры вставленного текста", () => {
    expect(parseOtpValue("123-456", 6)).toBe("123456");
    expect(parseOtpValue("Код: 12 34", 6)).toBe("1234");
  });

  it("обрезает до длины кода после очистки", () => {
    expect(parseOtpValue("1-2-3-4-5", 4)).toBe("1234");
  });

  it("без цифр — пустая строка", () => {
    expect(parseOtpValue("abc", 4)).toBe("");
  });
});

describe("activeOtpCell", () => {
  it("указывает на первую пустую ячейку", () => {
    expect(activeOtpCell(0, 6)).toBe(0);
    expect(activeOtpCell(3, 6)).toBe(3);
  });

  it("у полного кода — последняя ячейка", () => {
    expect(activeOtpCell(6, 6)).toBe(5);
  });
});

describe("isOtpGroupStart", () => {
  const starts = (length: number, groupSize?: number) =>
    Array.from({ length }, (_, index) => index).filter(index =>
      isOtpGroupStart(index, groupSize),
    );

  it("делит код на группы, перед первой ячейкой разделителя нет", () => {
    expect(starts(6, 3)).toEqual([3]);
    expect(starts(6, 2)).toEqual([2, 4]);
  });

  it("без groupSize групп нет", () => {
    expect(starts(6)).toEqual([]);
    expect(starts(6, 0)).toEqual([]);
  });
});
