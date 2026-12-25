import { Container, Content, ScrollView, Text } from "@shared/ui";
import React, { FC, Fragment } from "react";

import { CHART_EXAMPLES } from "./chart-examples";
import { ChartCard } from "./ChartCard";
import { useStagedCount } from "./useStagedCount";

/** Столько карточек помещается на первый экран. */
const INITIAL_EXAMPLES = 2;

/** Витрина графиков кита. */
export const ChartsDemo: FC = () => {
  const count = useStagedCount(CHART_EXAMPLES.length, INITIAL_EXAMPLES);

  return (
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

          {CHART_EXAMPLES.slice(0, count).map(
            ({ group, title, description, Example }) => (
              <Fragment key={title}>
                {!!group && (
                  <Text textStyle={"Title_M"} color={"textSecondary"} mb={8}>
                    {group}
                  </Text>
                )}
                <ChartCard title={title} description={description}>
                  <Example />
                </ChartCard>
              </Fragment>
            ),
          )}
        </Content>
      </ScrollView>
    </Container>
  );
};
