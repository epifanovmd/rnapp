import { Col, Row, Text } from "@shared/ui";
import type { ActivePoint } from "@shared/ui/chart";
import React, { FC } from "react";
import { StyleSheet, View } from "react-native";

interface ITooltipCardProps {
  title: string;
  points: ActivePoint[];
}

/** Тултип из компонентов кита. */
export const TooltipCard: FC<ITooltipCardProps> = ({ title, points }) => (
  <Col bg={"surface"} radius={12} ph={12} pv={8} gap={4}>
    <Text textStyle={"Caption_M1"}>{title}</Text>
    {points.map(({ series, datum }) => (
      <Row key={series.id} gap={6} alignItems={"center"}>
        <View style={[styles.dot, { backgroundColor: series.color }]} />
        <Text textStyle={"Caption_M3"} color={"textSecondary"}>
          {series.label}
        </Text>
        <Text textStyle={"Caption_M1"}>{datum.y}</Text>
      </Row>
    ))}
  </Col>
);

const styles = StyleSheet.create({
  dot: { width: 8, height: 8, borderRadius: 2 },
});
