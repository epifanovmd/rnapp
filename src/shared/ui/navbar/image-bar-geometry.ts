/** Во сколько раз картинка растягивается на оттягивании, не больше. */
export const IMAGE_BAR_MAX_STRETCH = 2;

export interface IImageBarFrame {
  /** Сдвиг окна обрезки: его нижний край — нижний край шапки, px. */
  clipShift: number;
  /** Сдвиг содержимого внутри окна: середина — по середине видимой части, px. */
  contentShift: number;
  /** Масштаб картинки: растёт на оттягивании, при схлопывании не меняется. */
  imageScale: number;
  /** Масштаб затемнения по высоте: градиент всегда на всю видимую часть. */
  scrimScale: number;
}

/**
 * Рамка картинки при видимой высоте `visible` (worklet). Раскладка постоянна —
 * окно обрезки высотой `height × IMAGE_BAR_MAX_STRETCH`, картинка высотой
 * `height` у его нижнего края, — меняются только трансформы.
 */
export const imageBarFrame = (
  visible: number,
  height: number,
): IImageBarFrame => {
  "worklet";

  const limit = height * IMAGE_BAR_MAX_STRETCH;
  const current = Math.min(Math.max(visible, 0), limit);
  const ratio = height > 0 ? current / height : 1;

  return {
    clipShift: current - limit,
    contentShift: (height - current) / 2,
    imageScale: Math.max(ratio, 1),
    scrimScale: ratio,
  };
};
