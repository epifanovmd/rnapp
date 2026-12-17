import React, { FC, memo } from "react";
import { StyleSheet } from "react-native";

import { Skeleton } from "../skeleton";

/**
 * Стандартный скелетон загрузки: пульсирующая заливка на всю площадь.
 * Форму (радиус) задаёт контейнер Image — он обрезает содержимое. Размер
 * явный: высота Skeleton по умолчанию (16) главнее растяжения absoluteFill.
 */
export const ImageSkeleton: FC = memo(() => (
  <Skeleton
    width={"100%"}
    height={"100%"}
    borderRadius={0}
    style={StyleSheet.absoluteFill}
  />
));
