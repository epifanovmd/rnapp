import { createContext, useContext } from "react";
import { StyleSheet, ViewStyle } from "react-native";

const styles = StyleSheet.create({
  visible: StyleSheet.absoluteFill as ViewStyle,
  hidden: { position: "absolute", width: 0, height: 0 },
});

/** Виден ли холст в окне — см. `OffscreenFreeze`. */
export const CanvasVisibilityContext = createContext(true);

/**
 * Стиль холста внутри `OffscreenFreeze`: за экраном — нулевой размер, рисовать
 * не во что, и отрисовка не ждёт буфер. Вернувшийся размер сам перерисовывает
 * холст.
 */
export const useCanvasStyle = (): ViewStyle =>
  useContext(CanvasVisibilityContext) ? styles.visible : styles.hidden;
