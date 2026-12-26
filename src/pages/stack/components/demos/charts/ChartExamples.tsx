import { Text } from "@shared/ui";
import React, { FC, Fragment } from "react";

import { CHART_EXAMPLES } from "./chart-examples";
import { ChartCard } from "./ChartCard";
import { useStagedCount } from "./useStagedCount";

/** Столько карточек помещается на первый экран. */
export const INITIAL_EXAMPLES = 2;

/** Карточки примеров: сразу первый экран, остальные — по одной. */
export const ChartExamples: FC = () => {
  const count = useStagedCount(CHART_EXAMPLES.length, INITIAL_EXAMPLES);

  return CHART_EXAMPLES.slice(0, count).map(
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
  );
};
