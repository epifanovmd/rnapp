import {
  FIELD_CAPTION_LINE,
  FIELD_VALUE_LINE,
  fieldContentHeight,
} from "../field/field-metrics"; // чистый лист без UI: модуль тестируется в node

const CONTENT = fieldContentHeight();
/** Подпись на месте значения: по центру поля. */
const REST_INSET = (CONTENT - FIELD_VALUE_LINE) / 2;
/** Подпись над значением: блок «подпись + значение» по центру поля. */
const ACTIVE_TOP = (CONTENT - FIELD_CAPTION_LINE - FIELD_VALUE_LINE) / 2;

export interface ITextFieldLabelLayoutInput {
  /** Поле в фокусе или заполнено — label над значением. */
  active: boolean;
  /** Измеренная высота label (все строки); 0 — ещё не измерен. */
  labelHeight: number;
}

export interface ITextFieldLabelLayout {
  /** Отступ label от верха области содержимого. */
  top: number;
  /** Отступ строки ввода: ниже всех строк label над значением. */
  inputOffset: number;
  /** Минимальная высота содержимого по label на месте ввода: длинный label не выходит за поле. */
  minHeight: number;
}

/**
 * Положение плавающего label и строки ввода по измеренной высоте label: в покое
 * label по центру поля, над значением — блок «label + значение» по центру, как у
 * Select. Длинный label переносится в ширину поля, а поле растёт симметрично.
 */
export const resolveTextFieldLabelLayout = ({
  active,
  labelHeight,
}: ITextFieldLabelLayoutInput): ITextFieldLabelLayout => {
  if (active) {
    return {
      top: ACTIVE_TOP,
      inputOffset: Math.max(FIELD_CAPTION_LINE, labelHeight),
      minHeight: 0,
    };
  }
  const height = labelHeight || FIELD_VALUE_LINE;

  return {
    top: Math.max(REST_INSET, (CONTENT - height) / 2),
    inputOffset: 0,
    minHeight: height + REST_INSET * 2,
  };
};
