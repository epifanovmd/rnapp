import type { ScreenProps, TStackTransition } from "@shared/lib/navigation";
import { useNavigation } from "@shared/lib/navigation";
import { Button, ListItem } from "@shared/ui";
import React, { FC, memo } from "react";

import { DemoScreen, DemoSection } from "../DemoScreen";

type TTransitionTargetParams = { transition?: TStackTransition } | undefined;

const ROWS = Array.from({ length: 8 }, (_, index) => `Строка ${index + 1}`);

/** Экран, который открывается переходом из параметра `transition`. */
export const TransitionTargetDemo: FC<ScreenProps<TTransitionTargetParams>> =
  memo(({ route }) => {
    const { goBack } = useNavigation();

    return (
      <DemoScreen>
        <DemoSection
          title={route.params?.transition ?? "slide"}
          description={"Вернуться — кнопкой, шапкой или свайпом"}
        >
          <Button title={"Назад"} onPress={goBack} />
          {ROWS.map(row => (
            <ListItem key={row} title={row} subtitle={"Содержимое экрана"} />
          ))}
        </DemoSection>
      </DemoScreen>
    );
  });
