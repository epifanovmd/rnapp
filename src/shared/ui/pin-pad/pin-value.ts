/** Дописывает цифру; полный код не меняется. */
export const appendPinDigit = (
  value: string,
  digit: string,
  length: number,
): string => (value.length < length ? value + digit : value);

/** Стирает последнюю цифру. */
export const removePinDigit = (value: string): string => value.slice(0, -1);
