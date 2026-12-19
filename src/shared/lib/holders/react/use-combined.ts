import { CombinedHolder, type IHolderLike } from "../base/combined-holder";
import { useHolder } from "./use-holder";

/** Сводный статус холдеров компонента; список читается при монтировании. */
export const useCombined = (...holders: IHolderLike[]): CombinedHolder =>
  useHolder(() => new CombinedHolder(holders));
