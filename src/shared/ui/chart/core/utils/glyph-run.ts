import type { SkFont } from "./label-style";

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

export interface PositionedGlyph {
  id: number;
  pos: { x: number; y: number };
}

/** Глифы расставленных подписей одним массивом — для одного узла `Glyphs`. */
export const layoutGlyphs = (
  runs: (GlyphRun | null)[],
  placed: { index: number; x: number; y: number }[],
): PositionedGlyph[] => {
  "worklet";

  const glyphs: PositionedGlyph[] = [];

  for (const { index, x, y } of placed) {
    const run = runs[index];

    if (!run) continue;

    for (let glyph = 0; glyph < run.ids.length; glyph++) {
      glyphs.push({
        id: run.ids[glyph],
        pos: { x: x + run.offsets[glyph], y },
      });
    }
  }

  return glyphs;
};
