import { defaultTabBarSurface } from "../tab-bar-surface";

describe("defaultTabBarSurface", () => {
  it("Android — сплошной фон: размытие перерисовывает всё окно в каждом кадре", () => {
    expect(defaultTabBarSurface("android")).toBe("solid");
  });

  it("iOS — размытие", () => {
    expect(defaultTabBarSurface("ios")).toBe("blur");
  });
});
