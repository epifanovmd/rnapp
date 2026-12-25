import { toTabBarItem } from "../tab-bar-item";

describe("toTabBarItem", () => {
  it("подпись — строковый tabBarLabel, иначе title", () => {
    expect(toTabBarItem("a", { title: "T", tabBarLabel: "L" }).title).toBe("L");
    expect(
      toTabBarItem("a", { title: "T", tabBarLabel: () => null }).title,
    ).toBe("T");
  });

  it("имя для чтения с экрана — своё или подпись", () => {
    expect(toTabBarItem("a", { title: "T" }).accessibilityLabel).toBe("T");
    expect(
      toTabBarItem("a", { title: "T", tabBarAccessibilityLabel: "A" })
        .accessibilityLabel,
    ).toBe("A");
  });

  it("одинаковые опции — равные вкладки, в том числе без иконки", () => {
    const tabBarIcon = () => null;

    expect(toTabBarItem("a", { tabBarIcon }).renderIcon).toBe(tabBarIcon);
    expect(toTabBarItem("a").renderIcon).toBe(toTabBarItem("a").renderIcon);
  });
});
