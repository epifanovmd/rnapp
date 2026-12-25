import { useEffect, useRef } from "react";
import { SharedValue, useSharedValue } from "react-native-reanimated";

/** Shared value, следующее за значением из React; то же значение повторно не передаётся. */
export const useSyncedSharedValue = <T>(value: T): SharedValue<T> => {
  const shared = useSharedValue(value);
  const sentRef = useRef(value);

  useEffect(() => {
    if (sentRef.current === value) return;

    sentRef.current = value;
    shared.value = value;
  }, [value, shared]);

  return shared;
};
