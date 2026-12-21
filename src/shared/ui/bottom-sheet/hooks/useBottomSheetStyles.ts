import { useTheme } from "@shared/lib/theme";
import { useMemo } from "react";

import { TBottomSheetProps } from "../types";

export const useBottomSheetStyles = (): Pick<
  TBottomSheetProps,
  | "style"
  | "backgroundStyle"
  | "containerStyle"
  | "handleStyle"
  | "handleIndicatorStyle"
> => {
  const { colors } = useTheme();

  const backgroundStyle = useMemo<TBottomSheetProps["backgroundStyle"]>(
    () => ({
      backgroundColor: colors.surfaceElevated,
    }),
    [colors.surfaceElevated],
  );

  const handleStyle = useMemo<TBottomSheetProps["handleStyle"]>(
    () => ({
      padding: 8,
    }),
    [],
  );

  const handleIndicatorStyle = useMemo<
    TBottomSheetProps["handleIndicatorStyle"]
  >(
    () => ({
      backgroundColor: colors.textSecondary,
      width: 50,
    }),
    [colors.textSecondary],
  );

  return {
    backgroundStyle,
    handleStyle,
    handleIndicatorStyle,
  };
};
