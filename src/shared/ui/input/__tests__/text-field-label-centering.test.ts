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
      labelHeight: LABEL_LINE,
    });

    expect(top).toBe(CONTENT - LABEL_LINE - top);
  });

  it("над значением блок «подпись + значение» по центру — как у Select", () => {
    const { top } = resolveTextFieldLabelLayout({
      active: true,
      labelHeight: CAPTION_LINE,
    });

    expect(top).toBe(CONTENT - CAPTION_LINE - VALUE_LINE - top);
  });

  it("длинная подпись в покое: поле растёт симметрично", () => {
    const layout = resolveTextFieldLabelLayout({
      active: false,
      labelHeight: 40,
    });

    expect(layout.minHeight - 40 - layout.top).toBe(layout.top);
  });
});
