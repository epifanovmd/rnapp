import type { ChartViewport } from "../../viewport/useChartViewport";
import { useViewportGestures } from "../useViewportGestures";

type THandlers = Record<string, (event: Record<string, number>) => void>;

const mockGestures: Record<string, THandlers> = {};

jest.mock("react-native-gesture-handler", () => {
  const capture = (name: string) => (config: THandlers) => {
    mockGestures[name] = config;

    return config;
  };

  return {
    usePanGesture: capture("pan"),
    usePinchGesture: capture("pinch"),
    useTapGesture: capture("tap"),
  };
});

jest.mock("react-native-reanimated", () => ({
  useSharedValue: (value: unknown) => ({ value }),
  withDecay: () => 0,
}));

const PLOT = {
  left: 0,
  right: 100,
  top: 0,
  bottom: 100,
  width: 100,
  height: 100,
};

/** Окно 40–60 на данных 0–100. */
const setup = () => {
  const setNow = jest.fn();
  const notify = jest.fn();
  const inspecting = { value: false };
  const navigating = { value: false };
  const viewport = {
    start: { value: 40 },
    end: { value: 60 },
    initialSpan: 0,
    worklets: {
      limits: () => ({ min: 0, max: 100, minSpan: 1 }),
      range: () => ({ start: 40, end: 60 }),
      setNow,
      animateTo: jest.fn(),
      notify,
      stop: jest.fn(),
    },
  } as unknown as ChartViewport;

  // eslint-disable-next-line react-hooks/rules-of-hooks -- хуки RN заменены моками, рендер не нужен
  const gestures = useViewportGestures(viewport, {
    enabled: true,
    zoom: {
      pan: true,
      pinch: true,
      doubleTap: true,
      doubleTapFactor: 2,
      inertia: true,
      inspectDelay: 250,
    },
    plot: PLOT,
    xReverse: false,
    inspecting: inspecting as never,
    navigating: navigating as never,
  });

  return { setNow, notify, inspecting, navigating, viewport, gestures };
};

describe("useViewportGestures", () => {
  it("прокрутка двигает окно", () => {
    const { setNow, gestures } = setup();

    mockGestures.pan.onActivate({});
    mockGestures.pan.onUpdate({ changeX: 10 });

    expect(setNow).toHaveBeenLastCalledWith({ start: 38, end: 58 });
    expect(gestures.panActive.value).toBe(true);
  });

  it("пока палец ведёт окно, выставлен признак навигации", () => {
    const { navigating } = setup();

    mockGestures.pan.onActivate({});
    expect(navigating.value).toBe(true);
    mockGestures.pan.onFinalize({});
    expect(navigating.value).toBe(false);
  });

  it("под перекрестием движение пальца окно не прокручивает", () => {
    const { setNow, inspecting, gestures } = setup();

    inspecting.value = true;
    mockGestures.pan.onActivate({});
    mockGestures.pan.onUpdate({ changeX: 10 });

    expect(setNow).not.toHaveBeenCalled();
    expect(gestures.panActive.value).toBe(false);
  });

  it("отпускание после перекрестия — без инерции и оповещения", () => {
    const { notify, inspecting, viewport } = setup();

    inspecting.value = true;
    mockGestures.pan.onActivate({});
    // Перекрестие гаснет раньше, чем приходит конец прокрутки.
    inspecting.value = false;
    mockGestures.pan.onUpdate({ changeX: 10 });
    mockGestures.pan.onDeactivate({ velocityX: 2000 });

    expect(viewport.start.value).toBe(40);
    expect(notify).not.toHaveBeenCalled();
  });

  it("диапазон двумя пальцами не зумит", () => {
    const { setNow, inspecting, gestures } = setup();

    inspecting.value = true;
    mockGestures.pinch.onActivate({
      scale: 1,
      focalX: 50,
      numberOfPointers: 2,
    });
    mockGestures.pinch.onUpdate({ scale: 2, focalX: 50, numberOfPointers: 2 });
    mockGestures.pinch.onDeactivate({});
    mockGestures.pinch.onFinalize({});

    expect(setNow).not.toHaveBeenCalled();
    expect(gestures.pinchActive.value).toBe(false);
  });
});
