import {
  FIELD_INPUT_LINE,
  FIELD_METRICS,
  fieldContentHeight,
  fieldHeight,
} from "../../field/field-metrics";
import { resolveTextFieldLabelLayout } from "../text-field-label-layout";

describe("field-metrics", () => {
  it("однострочная подпись: высота поля не меняется при фокусе", () => {
    const rest = resolveTextFieldLabelLayout({
      active: false,
      restLabelHeight: 20,
      activeLabelHeight: 16,
    });
    const focused = resolveTextFieldLabelLayout({
      active: true,
      restLabelHeight: 20,
      activeLabelHeight: 16,
    });

    expect(fieldHeight(focused.inputOffset + FIELD_INPUT_LINE)).toBe(
      fieldHeight(Math.max(rest.minHeight, FIELD_INPUT_LINE)),
    );
  });

  it("поле без подписи — минимальной высоты", () => {
    expect(fieldHeight(FIELD_INPUT_LINE)).toBe(FIELD_METRICS.medium.minHeight);
    expect(fieldHeight(FIELD_INPUT_LINE, "small")).toBe(
      FIELD_METRICS.small.minHeight,
    );
  });

  it("область содержимого — минимальная высота без отступов", () => {
    expect(fieldContentHeight()).toBe(40);
    expect(fieldContentHeight("small")).toBe(32);
  });
});
