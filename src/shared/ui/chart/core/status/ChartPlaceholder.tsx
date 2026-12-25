import React, { FC, ReactElement } from "react";
import { StyleSheet, View } from "react-native";

import { Skeleton } from "../../../skeleton";
import { Text } from "../../../text";
import type { ChartPlotRect } from "../types";

export interface ChartPlaceholderProps {
  status: "loading" | "empty";
  /** Область построения — заглушка стоит на месте графика. */
  plot: ChartPlotRect;
  /** Название графика для программ чтения с экрана. */
  label: string;
  emptyText: string;
  renderLoading?: () => ReactElement | null;
  renderEmpty?: () => ReactElement | null;
}

/** Место графика, пока показывать нечего: загрузка или нет данных. */
export const ChartPlaceholder: FC<ChartPlaceholderProps> = ({
  status,
  plot,
  label,
  emptyText,
  renderLoading,
  renderEmpty,
}) => {
  const custom = status === "loading" ? renderLoading : renderEmpty;

  if (custom) {
    return <View style={styles.center}>{custom()}</View>;
  }

  if (status === "loading") {
    return (
      <View
        style={styles.fill}
        accessible
        accessibilityLabel={`${label}, загрузка`}
        accessibilityState={{ busy: true }}
      >
        <Skeleton
          width={plot.width}
          height={plot.height}
          borderRadius={8}
          style={{ marginLeft: plot.left, marginTop: plot.top }}
        />
      </View>
    );
  }

  return (
    <View
      style={styles.center}
      accessible
      accessibilityLabel={`${label}, ${emptyText}`}
    >
      <Text textStyle={"Body_S2"} color={"textSecondary"}>
        {emptyText}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  fill: { flex: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
});
