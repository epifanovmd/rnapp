import { useState } from "react";
import { useFrameCallback, useSharedValue } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

export interface IFrameStats {
  /** Кадров UI-потока за последнюю секунду. */
  fps: number;
  /** Самый долгий кадр за неё, мс. */
  worst: number;
}

const WINDOW = 1000;

/** Плавность UI-потока, обновляется раз в секунду. */
export const useFrameStats = (): IFrameStats | null => {
  const [stats, setStats] = useState<IFrameStats | null>(null);
  const elapsed = useSharedValue(0);
  const frames = useSharedValue(0);
  const worst = useSharedValue(0);

  useFrameCallback(({ timeSincePreviousFrame }) => {
    if (timeSincePreviousFrame === null) return;

    elapsed.value += timeSincePreviousFrame;
    frames.value += 1;
    worst.value = Math.max(worst.value, timeSincePreviousFrame);

    if (elapsed.value < WINDOW) return;

    scheduleOnRN(setStats, {
      fps: Math.round((frames.value * WINDOW) / elapsed.value),
      worst: Math.round(worst.value),
    });
    elapsed.value = 0;
    frames.value = 0;
    worst.value = 0;
  });

  return stats;
};
