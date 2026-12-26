import {
  Col,
  Container,
  Content,
  ScrollView,
  Skeleton,
  Text,
} from "@shared/ui";
import React, { FC } from "react";

import { AfterTransition } from "../AfterTransition";
import { ChartExamples, INITIAL_EXAMPLES } from "./ChartExamples";

/** Примерная высота карточки графика, px. */
const CARD_HEIGHT = 300;

const PLACEHOLDER = (
  <Col gap={16}>
    {Array.from({ length: INITIAL_EXAMPLES }, (_, index) => (
      <Skeleton key={index} height={CARD_HEIGHT} borderRadius={16} />
    ))}
  </Col>
);

/** Витрина графиков кита. */
export const ChartsDemo: FC = () => (
  <Container edges={[]}>
    <ScrollView>
      <Content>
        <Text textStyle={"Title_L"} mb={4}>
          Charts
        </Text>
        <Text textStyle={"Body_S2"} color={"textSecondary"} mb={16}>
          {
            "Линии, области, столбцы и свечи на Skia и Reanimated (`@shared/ui/chart`)."
          }
        </Text>

        <AfterTransition fallback={PLACEHOLDER}>
          <ChartExamples />
        </AfterTransition>
      </Content>
    </ScrollView>
  </Container>
);
