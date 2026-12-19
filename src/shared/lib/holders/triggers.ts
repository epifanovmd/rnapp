import { type IActivitySource, type RefetchTrigger } from "./holder.types";

/** Перезапрос при возврате в приложение (вкладка видима, приложение активно). */
export const whenActive =
  (source: IActivitySource): RefetchTrigger =>
  callback =>
    source.onChange(isActive => {
      if (isActive) callback();
    });

/** Перезапрос при появлении сети. Структурно — `INetworkStatusService`. */
export const whenOnline =
  (source: { onOnline(callback: () => void): () => void }): RefetchTrigger =>
  callback =>
    source.onOnline(callback);
