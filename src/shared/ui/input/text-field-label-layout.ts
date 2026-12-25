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
  /** Высота подписи в типографике покоя (Body_M2, все строки); 0 — ещё не измерена. */
  restLabelHeight: number;
  /** Высота подписи в типографике над значением (Caption_M3, все строки); 0 — ещё не измерена. */
  activeLabelHeight: number;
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
 * Положение плавающего label и строки ввода. Позиция label — только из метрик
 * состояния (цель анимации стабильна), а измеренные высоты каждой типографики
 * задают запас места: в покое — симметричный отступ под все строки label, над
 * значением — отступ строки ввода.
 */
export const resolveTextFieldLabelLayout = ({
  active,
  restLabelHeight,
  activeLabelHeight,
}: ITextFieldLabelLayoutInput): ITextFieldLabelLayout => {
  if (active) {
    return {
      top: ACTIVE_TOP,
      inputOffset: Math.max(FIELD_CAPTION_LINE, activeLabelHeight),
      minHeight: 0,
    };
  }
  const height = restLabelHeight || FIELD_VALUE_LINE;

  return {
    top: REST_INSET,
    inputOffset: 0,
    minHeight: height + REST_INSET * 2,
  };
};

/** Размер шрифта подписи: на месте значения и над ним. */
export interface ITextFieldLabelFonts {
  rest: number;
  active: number;
}

/**
 * Трансформ подписи (worklet) при `progress` 0 — покой, 1 — над значением.
 * Раскладка подписи сразу конечная (`active`), а путь к ней — масштаб и сдвиг
 * от левого верхнего угла: размер текста и середина строки на экране зависят
 * только от `progress`, поэтому смена раскладки не видна.
 */
export const textFieldLabelTransform = (
  progress: number,
  active: boolean,
  fonts: ITextFieldLabelFonts,
) => {
  "worklet";

  const fontSize = fonts.rest + (fonts.active - fonts.rest) * progress;
  const scale = fontSize / (active ? fonts.active : fonts.rest);
  const restCenter = REST_INSET + FIELD_VALUE_LINE / 2;
  const activeCenter = ACTIVE_TOP + FIELD_CAPTION_LINE / 2;
  const center = restCenter + (activeCenter - restCenter) * progress;
  const top = active ? ACTIVE_TOP : REST_INSET;
  const line = active ? FIELD_CAPTION_LINE : FIELD_VALUE_LINE;

  return { translateY: center - (line / 2) * scale - top, scale };
};
