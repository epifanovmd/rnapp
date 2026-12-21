/** Размер тела поля: обычное и компактное (поиск). */
export type TFieldSize = "medium" | "small";

/**
 * Размеры тела поля — общие для TextField, Select и других полей кита: одинаковая
 * высота, отступы и выравнивание текста. Рамка состояний есть всегда (в покое
 * прозрачная) и входит в отступы — высота не меняется при фокусе или ошибке.
 */
export const FIELD_METRICS = {
  medium: {
    minHeight: 60,
    paddingVertical: 10,
    paddingHorizontal: 16,
    radius: 16,
  },
  small: {
    minHeight: 44,
    paddingVertical: 6,
    paddingHorizontal: 12,
    radius: 12,
  },
} as const;

/** Рамка состояний (фокус, ошибка). */
export const FIELD_BORDER_WIDTH = 1;

/** Строка значения (Body_M2) и подписи над ним (Caption_M3). */
export const FIELD_VALUE_LINE = 20;
export const FIELD_CAPTION_LINE = 16;
/** Строка ввода TextInput: значение с запасом под курсор. */
export const FIELD_INPUT_LINE = 24;

/** Высота области содержимого минимального поля (внутри отступов и рамки). */
export const fieldContentHeight = (size: TFieldSize = "medium"): number => {
  const { minHeight, paddingVertical } = FIELD_METRICS[size];

  return minHeight - paddingVertical * 2;
};

/** Полная высота поля по высоте содержимого. */
export const fieldHeight = (
  contentHeight: number,
  size: TFieldSize = "medium",
): number => {
  const { minHeight, paddingVertical } = FIELD_METRICS[size];

  return Math.max(minHeight, contentHeight + paddingVertical * 2);
};
