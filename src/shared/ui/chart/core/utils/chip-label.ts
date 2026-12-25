import type { SkFont } from "./label-style";

/** Текст подписи и его ширина — меняются вместе, одним shared value. */
export interface ChipLabel {
  text: string;
  width: number;
}

export const EMPTY_CHIP: ChipLabel = { text: "", width: 0 };

export const measureChip = (
  font: Pick<SkFont, "measureText">,
  text: string,
): ChipLabel =>
  text === "" ? EMPTY_CHIP : { text, width: font.measureText(text).width };
