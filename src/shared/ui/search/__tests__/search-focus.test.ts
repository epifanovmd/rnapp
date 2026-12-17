import { isSearchOpenSettled } from "../search-focus";

describe("isSearchOpenSettled", () => {
  it("срабатывает, когда раскрытие дошло до конца", () => {
    expect(isSearchOpenSettled(1, 0.92, true)).toBe(true);
  });

  it("не срабатывает посреди раскрытия", () => {
    expect(isSearchOpenSettled(0.5, 0.4, true)).toBe(false);
  });

  it("не повторяется, пока поле раскрыто", () => {
    expect(isSearchOpenSettled(1, 1, true)).toBe(false);
  });

  it("не срабатывает вне режима поиска", () => {
    expect(isSearchOpenSettled(1, 0.9, false)).toBe(false);
  });

  it("при первом чтении уже раскрытого поля — срабатывает", () => {
    expect(isSearchOpenSettled(1, null, true)).toBe(true);
  });
});
