import { ITheme } from "../types";

// Темная тема
export const DARK_COLOR_THEME = {
  textPrimary: "#F5F5F7",
  textSecondary: "#A3A3AD",
  textTertiary: "#7E7E88",
  textDisabled: "#4E4E55",

  blue50: "#F0F4FF",
  blue100: "#DBE5FF",
  blue200: "#B8CCFF",
  blue300: "#85A7FF",
  blue400: "#5282FF",
  blue500: "#2965FF",
  blue600: "#0042EB",
  blue700: "#0033B8",
  blue800: "#00278A",
  blue900: "#001A5C",

  slate50: "#2E2E2E",
  slate100: "#454545",
  slate200: "#5C5C5C",
  slate300: "#757575",
  slate400: "#8F8F8F",
  slate500: "#A8A8A8",
  slate600: "#C2C2C2",
  slate700: "#DBDBDB",
  slate800: "#EDEDED",
  slate900: "#F7F7F7",

  gray100: "#171717",
  gray300: "#404040",
  gray500: "#737373",
  gray700: "#D4D4D4",
  gray900: "#F2F2F2",

  green50: "#F2FDF4",
  green100: "#E0FBE4",
  green500: "#107823",
  green600: "#1CCF3C",
  green700: "#16A22F",

  orange50: "#FFFAF0",
  orange100: "#FFF3DB",
  orange500: "#C37F00",
  orange600: "#EB9900",
  orange700: "#B87800",

  red50: "#FFF1F0",
  red100: "#FEDDDC",
  red500: "#F9423D",
  red600: "#E40D07",
  red700: "#B20A06",

  // Семантические акценты (переиспользуют тона фона/шкалы, без выделенных цветов под кнопки)
  primary: "#2965FF",
  primaryForeground: "#FFFFFF",

  secondary: "#3A3A3C",
  secondaryForeground: "#F5F5F7",

  danger: "#FF4D48",
  dangerForeground: "#FFFFFF",

  success: "#30C552",
  warning: "#FFA41F",
  info: "#5282FF",

  border: "#38383C",
  textLink: "#6B97FF",

  // Фоновые цвета: фон экрана → поверхность (карточки) → поднятая поверхность
  // (шторки, диалоги, тосты, меню). onSurface — полупрозрачная заливка контролов:
  // отличима от любого родителя. controlSelected — выбранный элемент на заливке.
  background: "#0B0B0C",
  surface: "#1C1C1E",
  surfaceElevated: "#2C2C2E",
  onSurface: "rgba(120, 120, 128, 0.32)",

  controlSelected: "#46464B",

  black: "#000000",
  white: "#FFFFFF",
  transparent: "transparent",
};

export const DARK_THEME: ITheme = {
  name: "Dark",
  colors: DARK_COLOR_THEME,
};
