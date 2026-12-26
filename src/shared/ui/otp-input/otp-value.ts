/** Код из введённого или вставленного текста: только цифры, не длиннее `length`. */
export const parseOtpValue = (text: string, length: number): string =>
  text.replace(/\D/g, "").slice(0, length);

/** Ячейка, в которую попадёт следующая цифра; у полного кода — последняя. */
export const activeOtpCell = (valueLength: number, length: number): number =>
  Math.min(valueLength, length - 1);

/** Перед ячейкой начинается новая группа: «123–456» при `groupSize` 3. */
export const isOtpGroupStart = (index: number, groupSize?: number): boolean =>
  !!groupSize && index > 0 && index % groupSize === 0;
