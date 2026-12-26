import { isStackTransition, STACK_TRANSITIONS } from "../stack-transitions";

jest.mock("react-native", () => ({
  Animated: {
    add: (a: number, b: number) => a + b,
    multiply: (a: number, b: number) => a * b,
  },
  Easing: { bezier: () => (value: number) => value },
}));

jest.mock("@react-navigation/stack", () => ({
  CardStyleInterpolators: { forHorizontalIOS: jest.fn() },
  TransitionSpecs: { TransitionIOSSpec: { animation: "spring", config: {} } },
}));

const SCREEN = { width: 400, height: 800 };

/** Прогресс перехода: `interpolate` сразу считает значение. */
const progressAt = (value: number) => ({
  interpolate: ({
    inputRange,
    outputRange,
  }: {
    inputRange: number[];
    outputRange: number[];
  }) => {
    const index = Math.max(
      1,
      inputRange.findIndex(edge => value <= edge),
    );
    const [from, to] = [inputRange[index - 1], inputRange[index]];
    const [start, end] = [outputRange[index - 1], outputRange[index]];

    return start + ((value - from) / (to - from)) * (end - start);
  },
});

const stylesAt = (
  name: keyof typeof STACK_TRANSITIONS,
  { current, next, inverted = 1 }: Record<string, number | undefined>,
) =>
  STACK_TRANSITIONS[name].cardStyleInterpolator!({
    current: { progress: progressAt(current ?? 0) },
    next: next === undefined ? undefined : { progress: progressAt(next) },
    inverted,
    layouts: { screen: SCREEN },
  } as never) as unknown as {
    cardStyle: { opacity?: number; transform: Record<string, number>[] };
    overlayStyle?: { opacity: number };
  };

const cardStyleAt = (...args: Parameters<typeof stylesAt>) =>
  stylesAt(...args).cardStyle;

const CUSTOM = ["depth", "rise", "zoom", "fadeShift"] as const;

describe("STACK_TRANSITIONS", () => {
  it.each(CUSTOM)("%s: открытый экран стоит на месте и непрозрачен", name => {
    const { opacity = 1, transform } = cardStyleAt(name, { current: 1 });

    expect(opacity).toBe(1);
    transform.forEach(({ scale, translateX, translateY }) => {
      expect(scale ?? 1).toBe(1);
      expect(translateX ?? 0).toBeCloseTo(0);
      expect(translateY ?? 0).toBeCloseTo(0);
    });
  });

  it("закрытый экран — за краем или прозрачен", () => {
    expect(cardStyleAt("depth", { current: 0 }).transform[0].translateX).toBe(
      SCREEN.width,
    );
    expect(cardStyleAt("rise", { current: 0 }).transform[0].translateY).toBe(
      SCREEN.height,
    );
    expect(cardStyleAt("zoom", { current: 0 }).opacity).toBe(0);
    expect(cardStyleAt("fadeShift", { current: 0 }).opacity).toBe(0);
  });

  it("RTL: горизонтальный сдвиг — с другой стороны", () => {
    expect(
      cardStyleAt("depth", { current: 0, inverted: -1 }).transform[0]
        .translateX,
    ).toBe(-SCREEN.width);
  });

  it("depth: экран под открытым уменьшен", () => {
    expect(
      cardStyleAt("depth", { current: 1, next: 1 }).transform[1].scale,
    ).toBeCloseTo(0.92);
  });

  it.each(["depth", "rise"] as const)(
    "%s: за уменьшенным экраном не виден экран ещё ниже",
    name => {
      const opacity = (next: number) =>
        stylesAt(name, { current: 1, next }).overlayStyle?.opacity;

      expect(opacity(0.01)).toBeCloseTo(1);
      expect(opacity(1)).toBeCloseTo(1);
    },
  );

  it("fadeShift: прежний экран не сдвигается и не открывает экран под ним", () => {
    cardStyleAt("fadeShift", { current: 1, next: 0.5 }).transform.forEach(
      ({ translateX }) => expect(translateX).toBeCloseTo(0),
    );
  });

  it("rise закрывается вертикальным жестом, остальные — горизонтальным", () => {
    expect(STACK_TRANSITIONS.rise.gestureDirection).toBe("vertical");
    expect(STACK_TRANSITIONS.slide.gestureDirection).toBe("horizontal");
  });
});

describe("isStackTransition", () => {
  it("принимает имена набора, отвергает прочее", () => {
    expect(isStackTransition("depth")).toBe(true);
    expect(isStackTransition("toString")).toBe(false);
    expect(isStackTransition(undefined)).toBe(false);
  });
});
