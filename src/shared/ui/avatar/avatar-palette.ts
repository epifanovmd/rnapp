/**
 * Цвета подложки инициалов: средние тона, одинаковые в обеих темах — белые инициалы
 * на каждом читаются (≥ 4,5 : 1), сами кружки видны и на тёмном фоне. Категориальная
 * палитра (как у мессенджеров), поэтому не из семантических токенов темы.
 */
export const AVATAR_PALETTE = [
  "#3B63D9",
  "#2E7D3E",
  "#B4570A",
  "#C23048",
  "#7A4CD1",
  "#0B7682",
  "#B0367A",
  "#5F5F6B",
] as const;

/** Стабильный цвет по имени: один человек — один цвет на всех экранах. */
export const avatarColor = (name: string): string => {
  let hash = 0;

  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) % 2147483647;
  }

  return AVATAR_PALETTE[Math.abs(hash) % AVATAR_PALETTE.length];
};
