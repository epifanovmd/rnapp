import { resolveScrimColor, resolveScrimStops } from "../image-bar-scrim";

const colors = { black: "#000000", primary: "#3366FF" } as never;

describe("resolveScrimStops", () => {
  it("по умолчанию — сверху плотнее", () => {
    expect(resolveScrimStops()).toEqual([
      { offset: 0, opacity: 0.6 },
      { offset: 0.5, opacity: 0.35 },
      { offset: 1, opacity: 0.2 },
    ]);
  });

  it("число — ровное затемнение", () => {
    expect(resolveScrimStops(0.4)).toEqual([{ offset: 0, opacity: 0.4 }]);
  });

  it("массив — градиент с равным шагом", () => {
    expect(resolveScrimStops([0.8, 0])).toEqual([
      { offset: 0, opacity: 0.8 },
      { offset: 1, opacity: 0 },
    ]);
  });

  it("пустой массив — без затемнения", () => {
    expect(resolveScrimStops([])).toEqual([]);
  });
});

describe("resolveScrimColor", () => {
  it("токен темы, значение, по умолчанию чёрный", () => {
    expect(resolveScrimColor("primary", colors)).toBe("#3366FF");
    expect(resolveScrimColor("#112233", colors)).toBe("#112233");
    expect(resolveScrimColor(undefined, colors)).toBe("#000000");
  });
});
