import type { DimensionValue } from "react-native";

export interface ISkeletonSizeInput {
  width?: DimensionValue;
  height?: DimensionValue;
  flex?: number;
  circle?: boolean;
}

export interface ISkeletonSize {
  width: DimensionValue;
  height: DimensionValue;
  flex?: number;
}

/**
 * Размер блока скелетона: по умолчанию на всю ширину и высотой строки (16);
 * круг — квадрат по `width`. Явная высота главнее растяжения по top/bottom.
 */
export const resolveSkeletonSize = ({
  width = "100%",
  height = 16,
  flex,
  circle,
}: ISkeletonSizeInput): ISkeletonSize =>
  circle
    ? { width, height: width }
    : { width, height, ...(flex !== undefined && { flex }) };
