import { NavLink, Text } from "@shared/ui";
import React, { FC, memo } from "react";

import { DemoScreen, DemoSection } from "../DemoScreen";
import { TRANSITION_EXAMPLES } from "./transition-examples";

/** Демо анимаций экранов: каждая ссылка открывает один экран своим переходом. */
export const TransitionsDemo: FC = memo(() => (
  <DemoScreen>
    {TRANSITION_EXAMPLES.map(({ transition, description }) => (
      <DemoSection
        key={transition}
        title={transition}
        description={description}
      >
        <NavLink
          to={"ComponentsTransitionTarget"}
          params={{ transition }}
          hitSlop={8}
        >
          <Text color={"textLink"}>{"Открыть →"}</Text>
        </NavLink>
      </DemoSection>
    ))}
  </DemoScreen>
));
