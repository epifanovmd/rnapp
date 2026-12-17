/** Минимальная высота поля: пустое и заполненное поле одной высоты. */
export const FIELD_MIN_HEIGHT = 60;
/** Рамка состояний (фокус, ошибка): есть всегда, в покое прозрачная. */
export const FIELD_BORDER_WIDTH = 1;
/** Отступы внутри рамки: вместе с ней — 10 и 16, как до рамки. */
export const FIELD_PADDING_VERTICAL = 10 - FIELD_BORDER_WIDTH;
export const FIELD_PADDING_HORIZONTAL = 16 - FIELD_BORDER_WIDTH;
/** Строка ввода (Body_M2). */
export const FIELD_INPUT_LINE = 24;

/** Полная высота поля по высоте содержимого — с отступами и рамкой. */
export const textFieldHeight = (contentHeight: number): number =>
  Math.max(
    FIELD_MIN_HEIGHT,
    contentHeight + (FIELD_PADDING_VERTICAL + FIELD_BORDER_WIDTH) * 2,
  );
