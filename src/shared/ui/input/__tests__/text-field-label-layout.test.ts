import { resolveTextFieldLabelLayout } from "../text-field-label-layout";

describe("resolveTextFieldLabelLayout", () => {
  it("однострочный label над значением: строка ввода на одну строку подписи ниже", () => {
    expect(
      resolveTextFieldLabelLayout({
        active: true,
        restLabelHeight: 20,
        activeLabelHeight: 16,
      }),
    ).toEqual({ top: 2, inputOffset: 16, minHeight: 0 });
  });

  it("длинный label переносится: строка ввода ниже всех его строк, а не под ними", () => {
    expect(
      resolveTextFieldLabelLayout({
        active: true,
        restLabelHeight: 20,
        activeLabelHeight: 48,
      }).inputOffset,
    ).toBe(48);
  });

  it("label ещё не измерен: отступ — одна строка подписи", () => {
    expect(
      resolveTextFieldLabelLayout({
        active: true,
        restLabelHeight: 0,
        activeLabelHeight: 0,
      }).inputOffset,
    ).toBe(16);
  });

  it("пустое поле: label на месте ввода, поле вмещает все его строки", () => {
    expect(
      resolveTextFieldLabelLayout({
        active: false,
        restLabelHeight: 40,
        activeLabelHeight: 16,
      }),
    ).toEqual({ top: 10, inputOffset: 0, minHeight: 60 });
  });

  it("пустое поле до измерения: одна строка подписи в покое", () => {
    expect(
      resolveTextFieldLabelLayout({
        active: false,
        restLabelHeight: 0,
        activeLabelHeight: 0,
      }),
    ).toEqual({ top: 10, inputOffset: 0, minHeight: 40 });
  });
});
