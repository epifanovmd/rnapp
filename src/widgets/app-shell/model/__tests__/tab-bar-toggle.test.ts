import { accumulateToggle, resolveScrollToggle } from "../tab-bar-toggle";

describe("accumulateToggle", () => {
  it("копит в одну сторону и переключает после порога", () => {
    expect(accumulateToggle(0, 5, 12)).toEqual({
      accumulated: 5,
      command: "none",
    });
    expect(accumulateToggle(10, 5, 12).command).toBe("hide");
    expect(accumulateToggle(-10, -5, 12).command).toBe("show");
  });

  it("после команды копит заново — не повторяет её на каждом кадре", () => {
    const first = accumulateToggle(10, 5, 12);
    const next = accumulateToggle(first.accumulated, 1, 12);

    expect(first.accumulated).toBe(0);
    expect(next.command).toBe("none");
  });

  it("смена направления копит заново", () => {
    expect(accumulateToggle(8, -3, 12)).toEqual({
      accumulated: -3,
      command: "none",
    });
  });
});

describe("resolveScrollToggle", () => {
  it("у края — сразу и со сбросом накопления", () => {
    expect(resolveScrollToggle(10, 1, "top")).toEqual({
      accumulated: 0,
      command: "show",
    });
    expect(resolveScrollToggle(-10, -1, "bottom")).toEqual({
      accumulated: 0,
      command: "hide",
    });
  });

  it("между краями — после порога", () => {
    expect(resolveScrollToggle(0, 5, null).command).toBe("none");
    expect(resolveScrollToggle(10, 5, null).command).toBe("hide");
  });

  it("worklet", () => {
    expect(resolveScrollToggle.toString()).toMatch(/["']worklet["']/);
  });
});
