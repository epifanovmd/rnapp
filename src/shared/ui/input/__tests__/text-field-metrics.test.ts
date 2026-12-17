import { resolveTextFieldLabelLayout } from "../text-field-label-layout";
import { FIELD_INPUT_LINE, textFieldHeight } from "../text-field-metrics";

describe("textFieldHeight", () => {
  it("однострочная подпись: высота поля не меняется при фокусе", () => {
    const rest = resolveTextFieldLabelLayout({
      active: false,
      labelHeight: 20,
    });
    const focused = resolveTextFieldLabelLayout({
      active: true,
      labelHeight: 16,
    });

    expect(textFieldHeight(focused.inputOffset + FIELD_INPUT_LINE)).toBe(
      textFieldHeight(Math.max(rest.minHeight, FIELD_INPUT_LINE)),
    );
  });

  it("поле без подписи — минимальной высоты", () => {
    expect(textFieldHeight(FIELD_INPUT_LINE)).toBe(60);
  });
});
