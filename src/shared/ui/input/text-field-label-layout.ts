/** Строка label над значением (Caption_M3). */
const ACTIVE_LINE = 16;
/** Отступ label на месте ввода (поле пустое, не в фокусе). */
const REST_TOP = 12;

export interface ITextFieldLabelLayoutInput {
  /** Поле в фокусе или заполнено — label над значением. */
  active: boolean;
  /** Измеренная высота label (все строки); 0 — ещё не измерен. */
  labelHeight: number;
}

export interface ITextFieldLabelLayout {
  /** Отступ label от верха поля. */
  top: number;
  /** Отступ строки ввода: ниже всех строк label над значением. */
  inputOffset: number;
  /** Минимальная высота поля по label на месте ввода: длинный label не выходит за поле. */
  minHeight: number;
}

/**
 * Положение плавающего label и строки ввода по измеренной высоте label: длинный label переносится в ширину поля, а
 * поле растёт под все его строки.
 */
export const resolveTextFieldLabelLayout = ({
  active,
  labelHeight,
}: ITextFieldLabelLayoutInput): ITextFieldLabelLayout => ({
  top: active ? 0 : REST_TOP,
  inputOffset: active ? Math.max(ACTIVE_LINE, labelHeight) : 0,
  minHeight: active ? 0 : REST_TOP + labelHeight,
});
