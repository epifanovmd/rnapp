import { isOverlayVisible } from "../search-demo-options";

jest.mock("@shared/ui", () => ({}));

describe("isOverlayVisible", () => {
  it("по режиму, активности и запросу", () => {
    expect(isOverlayVisible("none", true, false)).toBe(false);
    expect(isOverlayVisible("active", true, true)).toBe(true);
    expect(isOverlayVisible("empty", true, false)).toBe(true);
    expect(isOverlayVisible("empty", true, true)).toBe(false);
    expect(isOverlayVisible("active", false, false)).toBe(false);
  });
});
