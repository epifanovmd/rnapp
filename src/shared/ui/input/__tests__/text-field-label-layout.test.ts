import { resolveTextFieldLabelLayout } from "../text-field-label-layout";

describe("resolveTextFieldLabelLayout", () => {
  it("однострочный label над значением: строка ввода на одну строку подписи ниже", () => {
    expect(
      resolveTextFieldLabelLayout({ active: true, labelHeight: 16 }),
    ).toEqual({ top: 0, inputOffset: 16, minHeight: 0 });
  });

  it("длинный label переносится: строка ввода ниже всех его строк, а не под ними", () => {
    expect(
      resolveTextFieldLabelLayout({ active: true, labelHeight: 48 })
        .inputOffset,
    ).toBe(48);
  });

  it("label ещё не измерен: отступ — одна строка подписи", () => {
    expect(
      resolveTextFieldLabelLayout({ active: true, labelHeight: 0 }).inputOffset,
    ).toBe(16);
  });

  it("пустое поле: label на месте ввода, поле вмещает все его строки", () => {
    expect(
      resolveTextFieldLabelLayout({ active: false, labelHeight: 40 }),
    ).toEqual({ top: 12, inputOffset: 0, minHeight: 52 });
  });
});
