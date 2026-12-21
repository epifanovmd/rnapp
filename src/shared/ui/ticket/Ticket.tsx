import { useTheme } from "@shared/lib/theme";
import React, { useState } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import Svg, { Defs, Mask, Rect } from "react-native-svg";

export interface ITicketProps {
  topContent?: React.ReactNode;
  bottomContent?: React.ReactNode;
}

/**
 * Билет: карточка цвета поверхности с вырезами по линии отрыва и пунктиром.
 * Вырезы — маска: сквозь них виден фон под билетом, поэтому они заметны в любой теме.
 */
export const Ticket: React.FC<ITicketProps> = ({
  topContent,
  bottomContent,
}) => {
  const { colors } = useTheme();
  const { width: screenWidth } = useWindowDimensions();
  const ticketWidth = Math.min(screenWidth - 40, 320);

  const [topHeight, setTopHeight] = useState(0);
  const [bottomHeight, setBottomHeight] = useState(0);

  const notchRadius = 12;
  const cornerRadius = 20;
  const dashWidth = 4;
  const gapWidth = 4;

  // Общая высота билета = высота верхней части + высота нижней части
  const ticketHeight = topHeight + bottomHeight;
  // Позиция линии разделения (на стыке двух частей)
  const dashY = topHeight;

  const dashStartX = notchRadius;
  const dashEndX = ticketWidth - notchRadius;
  const dashLength = dashEndX - dashStartX;
  const dashCount = Math.floor(dashLength / (dashWidth + gapWidth));

  return (
    <View style={styles.container}>
      <Svg width={ticketWidth} height={ticketHeight}>
        <Defs>
          <Mask id="ticketMask">
            <Rect
              width={ticketWidth}
              height={ticketHeight}
              rx={cornerRadius}
              fill="white"
            />

            {/* Левый вырез на уровне линии разделения */}
            <Rect
              x={-notchRadius}
              y={dashY - notchRadius}
              width={notchRadius * 2}
              height={notchRadius * 2}
              rx={notchRadius}
              fill="black"
            />

            {/* Правый вырез на уровне линии разделения */}
            <Rect
              x={ticketWidth - notchRadius}
              y={dashY - notchRadius}
              width={notchRadius * 2}
              height={notchRadius * 2}
              rx={notchRadius}
              fill="black"
            />
          </Mask>

          <Mask id="dashMask">
            {Array.from({ length: dashCount }).map((_, index) => (
              <Rect
                key={index}
                x={dashStartX + index * (dashWidth + gapWidth)}
                y={dashY - 1}
                width={dashWidth}
                height={1}
                fill="white"
              />
            ))}
          </Mask>
        </Defs>

        <Rect
          width={ticketWidth}
          height={ticketHeight}
          rx={cornerRadius}
          fill={colors.surface}
          mask="url(#ticketMask)"
        />

        <Rect
          width={dashLength}
          x={dashStartX}
          height={2}
          y={dashY - 1}
          fill={colors.textDisabled}
          mask="url(#dashMask)"
        />
      </Svg>

      {/* Контент билета */}
      <View style={[styles.contentContainer, { width: ticketWidth }]}>
        {/* Верхняя часть */}
        <View
          style={styles.topSection}
          onLayout={event => {
            const { height } = event.nativeEvent.layout;

            setTopHeight(height);
          }}
        >
          {topContent}
        </View>

        {/* Нижняя часть */}
        <View
          style={styles.bottomSection}
          onLayout={event => {
            const { height } = event.nativeEvent.layout;

            setBottomHeight(height);
          }}
        >
          {bottomContent}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  contentContainer: {
    position: "absolute",
  },
  topSection: {
    padding: 20,
    paddingBottom: 24,
  },
  bottomSection: {
    padding: 20,
    paddingTop: 24,
  },
});
