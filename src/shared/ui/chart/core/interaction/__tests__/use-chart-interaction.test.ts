import type { ChartDimensions } from "../../types";
import { useChartInteraction } from "../useChartInteraction";

interface ITouchEvent {
  handlerTag: number;
  state: number;
  allTouches: { id: number; x: number; y: number }[];
  changedTouches: { id: number; x: number; y: number }[];
}

type THandlers = Record<string, (event?: ITouchEvent) => void>;

let mockHandlers: THandlers = {};

jest.mock("react", () => ({
  useCallback: (callback: unknown) => callback,
  useMemo: (factory: () => unknown) => factory(),
  useEffect: () => undefined,
}));

jest.mock("react-native-gesture-handler", () => ({
  State: { ACTIVE: 4 },
  GestureStateManager: { activate: () => undefined },
  usePanGesture: (config: THandlers) => {
    mockHandlers = config;

    return config;
  },
}));

jest.mock("react-native-reanimated", () => ({
  useSharedValue: (value: unknown) => ({ value }),
}));

const DIMENSIONS: ChartDimensions = {
  width: 100,
  height: 100,
  padding: { top: 0, right: 0, bottom: 0, left: 0 },
  plotWidth: 100,
  plotHeight: 100,
};

const touch = (x: number): ITouchEvent => ({
  handlerTag: 7,
  state: 2,
  allTouches: [{ id: 1, x, y: 50 }],
  changedTouches: [{ id: 1, x, y: 50 }],
});

const setup = (activateAfterLongPress: number) => {
  const navigating = { value: false };
  // eslint-disable-next-line react-hooks/rules-of-hooks -- хуки заменены моками, рендер не нужен
  const interaction = useChartInteraction(DIMENSIONS, {
    activateAfterLongPress,
    navigating: navigating as never,
  });

  return { interaction, navigating, handlers: mockHandlers };
};

describe("useChartInteraction", () => {
  it("с удержанием перекрестие появляется по активации и идёт за пальцем", () => {
    const { interaction, handlers } = setup(250);

    handlers.onTouchesDown(touch(30));
    expect(interaction.isActive.value).toBe(false);

    handlers.onActivate();
    handlers.onTouchesMove(touch(60));
    expect(interaction.isActive.value).toBe(true);
    expect(interaction.touchX.value).toBe(60);
  });

  it("прокрутка началась на миг раньше — застывшего перекрестия нет", () => {
    const { interaction, navigating, handlers } = setup(250);

    handlers.onTouchesDown(touch(30));
    navigating.value = true;
    handlers.onActivate();
    expect(interaction.isActive.value).toBe(false);

    handlers.onTouchesMove(touch(60));
    expect(interaction.isActive.value).toBe(false);
  });

  it("без удержания — сразу от касания", () => {
    const { interaction, handlers } = setup(0);

    handlers.onTouchesDown(touch(30));

    expect(interaction.isActive.value).toBe(true);
  });
});
