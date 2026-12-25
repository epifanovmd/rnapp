import type { SkFont } from "../../core";

/** Глифы подписи со смещениями от её левого края, px. */
export interface GlyphRun {
  ids: number[];
  offsets: number[];
  width: number;
}

/** Раскладывает текст в глифы шрифта — рисуются без повторного разбора текста. */
export const shapeGlyphs = (
  font: Pick<SkFont, "getGlyphIDs" | "getGlyphWidths">,
  text: string,
): GlyphRun => {
  const ids = font.getGlyphIDs(text);
  const offsets: number[] = [];
  let width = 0;

  for (const advance of font.getGlyphWidths(ids)) {
    offsets.push(width);
    width += advance;
  }

  return { ids, offsets, width };
};
