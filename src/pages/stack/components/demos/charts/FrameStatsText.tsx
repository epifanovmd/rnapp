import { Text } from "@shared/ui";
import React, { FC } from "react";

import { useFrameStats } from "./useFrameStats";

/** Частота кадров — отдельно, чтобы раз в секунду не перерисовывать график. */
export const FrameStatsText: FC = () => {
  const stats = useFrameStats();

  return (
    <Text textStyle={"Caption_M3"} color={"textSecondary"}>
      {stats
        ? `Кадров в секунду: ${stats.fps}, самый долгий — ${stats.worst} мс`
        : "Считаю кадры…"}
    </Text>
  );
};
