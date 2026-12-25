import { tabBarHideStyle } from "../tab-bar-hide-style";

jest.mock("@shared/lib/bars", () =>
  jest.requireActual("@shared/lib/bars/bar-visibility"),
);

describe("tabBarHideStyle", () => {
  it("показанная панель стоит на месте в полный размер", () => {
    expect(tabBarHideStyle("shrink", 0, 80)).toEqual({
      transform: [{ scale: 1 }, { translateY: 0 }],
    });
    expect(tabBarHideStyle("slide", 0, 80)).toEqual({
      transform: [{ translateY: 0 }],
    });
  });

  it("slide — вслед за смещением, shrink — сжатие и сдвиг по прогрессу", () => {
    expect(tabBarHideStyle("slide", 80, 80)).toEqual({
      transform: [{ translateY: 80 }],
    });
    expect(tabBarHideStyle("shrink", 80, 80)).toEqual({
      transform: [{ scale: 0.7 }, { translateY: 24 }],
    });
  });

  it("none — без стиля", () => {
    expect(tabBarHideStyle("none", 80, 80)).toEqual({});
  });

  it("worklet", () => {
    expect(tabBarHideStyle.toString()).toMatch(/["']worklet["']/);
  });
});
