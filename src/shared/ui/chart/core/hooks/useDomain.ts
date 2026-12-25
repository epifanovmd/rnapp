import { useMemo } from "react";

import {
  ComputeDomainOptions,
  resolveDomain,
} from "../../scales/compute-domain";
import { useStableArray } from "./useStableArray";

/**
 * Вычисляет и стабилизирует домен оси.
 *
 * Если передан `fixed` — сразу возвращает его (явный домен). Иначе — из
 * экстента данных. Результат стабилизируется `useStableArray` — если значения
 * не изменились, ссылка остаётся прежней.
 */
export const useDomain = (
  min: number,
  max: number,
  options?: ComputeDomainOptions,
  fixed?: [number, number],
): [number, number] => {
  const { beginAtZero, paddingRatio } = options ?? {};

  return useStableArray(
    useMemo(
      () => fixed ?? resolveDomain(min, max, { beginAtZero, paddingRatio }),
      [min, max, beginAtZero, paddingRatio, fixed],
    ),
  );
};
