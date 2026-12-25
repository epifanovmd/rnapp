/** Рамка элемента в координатах окна, px. */
export interface WindowFrame {
  pageX: number;
  pageY: number;
  width: number;
  height: number;
}

/** Хотя бы часть рамки попадает в окно. */
export const isOnScreen = (
  frame: WindowFrame,
  windowWidth: number,
  windowHeight: number,
): boolean => {
  "worklet";

  return (
    frame.pageY < windowHeight &&
    frame.pageY + frame.height > 0 &&
    frame.pageX < windowWidth &&
    frame.pageX + frame.width > 0
  );
};
