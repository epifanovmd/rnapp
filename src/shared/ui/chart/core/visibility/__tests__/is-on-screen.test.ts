import { isOnScreen } from "../is-on-screen";

const at = (pageX: number, pageY: number) =>
  isOnScreen({ pageX, pageY, width: 300, height: 200 }, 400, 800);

describe("isOnScreen", () => {
  it("целиком или частично в окне", () => {
    expect(at(50, 100)).toBe(true);
    expect(at(50, -199)).toBe(true);
    expect(at(50, 799)).toBe(true);
    expect(at(-299, 100)).toBe(true);
  });

  it("за любым из краёв", () => {
    expect(at(50, -200)).toBe(false);
    expect(at(50, 800)).toBe(false);
    expect(at(400, 100)).toBe(false);
    expect(at(-300, 100)).toBe(false);
  });

  it("объявлен как worklet", () => {
    expect(isOnScreen.toString()).toMatch(/["']worklet["']/);
  });
});
