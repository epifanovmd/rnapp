import { textFieldLabelTransform } from "../text-field-label-layout";

const FONTS = { rest: 16, active: 12 };

/** Размер шрифта и середина первой строки на экране. */
const onScreen = (progress: number, active: boolean) => {
  const { translateY, scale } = textFieldLabelTransform(
    progress,
    active,
    FONTS,
  );
  const layout = active
    ? { top: 2, line: 16, font: 12 }
    : { top: 10, line: 20, font: 16 };

  return {
    fontSize: layout.font * scale,
    center: layout.top + translateY + (layout.line / 2) * scale,
  };
};

describe("textFieldLabelTransform", () => {
  it("в конечных состояниях трансформа нет — текст чёткий", () => {
    expect(textFieldLabelTransform(0, false, FONTS)).toEqual({
      translateY: 0,
      scale: 1,
    });
    expect(textFieldLabelTransform(1, true, FONTS)).toEqual({
      translateY: 0,
      scale: 1,
    });
  });

  it("смена раскладки посреди движения не видна", () => {
    for (const progress of [0, 0.25, 0.5, 0.8, 1]) {
      const rest = onScreen(progress, false);
      const active = onScreen(progress, true);

      expect(rest.fontSize).toBeCloseTo(active.fontSize);
      expect(rest.center).toBeCloseTo(active.center);
    }
  });

  it("worklet", () => {
    expect(textFieldLabelTransform.toString()).toMatch(/["']worklet["']/);
  });
});
