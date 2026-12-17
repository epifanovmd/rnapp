/**
 * Раскрытие поля только что закончилось в режиме поиска (worklet) — момент
 * для фокуса: показ клавиатуры занимает UI-поток, и посреди анимации
 * раскрытия это пропуск кадров.
 */
export const isSearchOpenSettled = (
  progress: number,
  previous: number | null,
  active: boolean,
): boolean => {
  "worklet";

  return active && progress >= 1 && (previous === null || previous < 1);
};
