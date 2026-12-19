import { isEqual } from "lodash";

interface IRefetchable<TArgs> {
  readonly isIdle: boolean;
  readonly args: TArgs | undefined;
  refresh(): unknown;
  load(args: TArgs): unknown;
}

/**
 * Перезапрос по событию для хука: только если холдер уже грузил. С теми же
 * аргументами — фоновое обновление; если отмена вернула холдеру прежние
 * аргументы, а `watch` уже другой, — загрузка с аргументами `watch`.
 */
export const refetchHolder = <TArgs>(
  holder: IRefetchable<TArgs>,
  args: TArgs,
): void => {
  if (holder.isIdle) return;

  if (isEqual(args, holder.args)) holder.refresh();
  else holder.load(args);
};
