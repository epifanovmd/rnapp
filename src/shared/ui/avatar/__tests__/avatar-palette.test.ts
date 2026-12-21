import { AVATAR_PALETTE, avatarColor } from "../avatar-palette";

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map(index => {
    const value = parseInt(hex.slice(index, index + 2), 16) / 255;

    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });

  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);

  return (hi + 0.05) / (lo + 0.05);
};

describe("AVATAR_PALETTE", () => {
  it.each(AVATAR_PALETTE)("белые инициалы читаются на %s (AA)", color => {
    expect(contrast("#FFFFFF", color)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(AVATAR_PALETTE)("%s виден на тёмном фоне", color => {
    expect(contrast(color, "#0B0B0C")).toBeGreaterThanOrEqual(3);
  });
});

describe("avatarColor", () => {
  it("стабилен для одного имени и берётся из палитры", () => {
    expect(avatarColor("Анна Смирнова")).toBe(avatarColor("Анна Смирнова"));
    expect(AVATAR_PALETTE).toContain(avatarColor("Анна Смирнова"));
    expect(AVATAR_PALETTE).toContain(avatarColor(""));
  });

  it("разные имена расходятся по палитре", () => {
    const names = [
      "Анна",
      "Борис",
      "Вера",
      "Глеб",
      "Дарья",
      "Егор",
      "Жанна",
      "Зоя",
    ];

    expect(new Set(names.map(avatarColor)).size).toBeGreaterThan(4);
  });
});
