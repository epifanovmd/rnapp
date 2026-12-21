import { fieldContentHeight } from "../../field/field-metrics";
import { resolveTextFieldLabelLayout } from "../text-field-label-layout";

/** Высота области содержимого минимального поля. */
const CONTENT = fieldContentHeight();
const LABEL_LINE = 20;
const CAPTION_LINE = 16;
const VALUE_LINE = 20;

describe("TextField: подпись ровно по центру поля", () => {
  it("в покое однострочная подпись — одинаковый отступ сверху и снизу", () => {
    const { top } = resolveTextFieldLabelLayout({
      active: false,
      restLabelHeight: LABEL_LINE,
      activeLabelHeight: CAPTION_LINE,
    });

    expect(top).toBe(CONTENT - LABEL_LINE - top);
  });

  it("над значением блок «подпись + значение» по центру — как у Select", () => {
    const { top } = resolveTextFieldLabelLayout({
      active: true,
      restLabelHeight: LABEL_LINE,
      activeLabelHeight: CAPTION_LINE,
    });

    expect(top).toBe(CONTENT - CAPTION_LINE - VALUE_LINE - top);
  });

  it("blur: подпись возвращается в покой по высоте покоя, а не активной", () => {
    expect(
      resolveTextFieldLabelLayout({
        active: false,
        restLabelHeight: VALUE_LINE,
        activeLabelHeight: CAPTION_LINE,
      }),
    ).toEqual({ top: 10, inputOffset: 0, minHeight: 40 });
  });

  it("focus: строка ввода поднимается по высоте активной подписи, а не покоя", () => {
    expect(
      resolveTextFieldLabelLayout({
        active: true,
        restLabelHeight: 40,
        activeLabelHeight: CAPTION_LINE,
      }),
    ).toEqual({ top: 2, inputOffset: 16, minHeight: 0 });
  });

  it("длинная подпись в покое: поле растёт симметрично", () => {
    const layout = resolveTextFieldLabelLayout({
      active: false,
      restLabelHeight: 40,
      activeLabelHeight: CAPTION_LINE,
    });

    expect(layout.minHeight - 40 - layout.top).toBe(layout.top);
  });
});
