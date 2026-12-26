import React, { ReactNode, useState } from "react";
import { act, create, ReactTestRenderer } from "react-test-renderer";

import type { ITouchableProps } from "../../touchable";
import { IPinPadProps, PinPad, TPinPadKeyRenderInfo } from "../PinPad";

const mockTrigger = jest.fn();
const mockKeyRender = jest.fn();

jest.mock("react-native", () => ({
  ...jest.requireActual("react-native"),
  View: ({ children }: { children?: ReactNode }) => children ?? null,
}));
jest.mock("react-native-haptic-feedback", () => ({
  HapticFeedbackTypes: { selection: "selection", notificationError: "error" },
  trigger: (type: string) => mockTrigger(type),
}));
jest.mock("@shared/lib/theme", () => ({ useTheme: () => ({ colors: {} }) }));
jest.mock("@shared/lib/hooks", () =>
  jest.requireActual("@shared/lib/hooks/use-code-value"),
);
jest.mock("../../icon", () => ({ Icon: () => null }));
jest.mock("../../text", () => ({
  Text: ({ children }: { children?: ReactNode }) => children ?? null,
}));
jest.mock("../../touchable", () => ({
  Touchable: ({ accessibilityLabel }: ITouchableProps) => {
    mockKeyRender(accessibilityLabel);

    return null;
  },
}));
jest.mock("../PinPadDots", () => ({ PinPadDots: () => null }));

const mount = (props: IPinPadProps) => {
  let renderer!: ReactTestRenderer;

  act(() => {
    renderer = create(<PinPad {...props} />);
  });

  const key = (label: string): ITouchableProps<string> =>
    renderer.root.find(
      node =>
        node.props.accessibilityLabel === label && "onPress" in node.props,
    ).props as ITouchableProps<string>;
  const press = (label: string) => {
    const { ctx, onPress } = key(label);

    onPress?.(ctx as string, {} as never);
  };

  const has = (label: string) =>
    renderer.root.findAll(node => node.props.accessibilityLabel === label)
      .length > 0;

  return {
    key,
    has,
    press: (...labels: string[]) => act(() => labels.forEach(press)),
    rerender: (next: IPinPadProps) =>
      act(() => renderer.update(<PinPad {...next} />)),
  };
};

beforeEach(() => {
  mockTrigger.mockClear();
  jest.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => jest.restoreAllMocks());

describe("PinPad", () => {
  it("набирает код и завершает его один раз, лишние цифры не принимает", () => {
    const onChange = jest.fn();
    const onComplete = jest.fn();
    const pad = mount({ onChange, onComplete });

    pad.press("1", "2", "3", "0", "5");

    expect(onChange).toHaveBeenLastCalledWith("1230");
    expect(onComplete.mock.calls).toEqual([["1230"]]);
  });

  it("удаляет последнюю цифру, долгим нажатием — весь код", () => {
    const onChange = jest.fn();
    const pad = mount({ onChange, defaultValue: "123" });

    pad.press("Удалить цифру");
    expect(onChange).toHaveBeenLastCalledWith("12");

    act(() =>
      pad.key("Удалить цифру").onLongPress?.(undefined as never, {} as never),
    );
    expect(onChange).toHaveBeenLastCalledWith("");
    expect(pad.key("Удалить цифру").disabled).toBe(true);
  });

  it("нажатие не перерисовывает клавиши, даже если колбэки новые на каждый рендер", () => {
    const Harness = () => {
      const [pin, setPin] = useState("");

      return (
        <PinPad
          value={pin}
          onChange={value => setPin(value)}
          onComplete={() => undefined}
        />
      );
    };
    let renderer!: ReactTestRenderer;

    act(() => {
      renderer = create(<Harness />);
    });
    mockKeyRender.mockClear();

    const key = renderer.root.find(
      node => node.props.accessibilityLabel === "1" && "onPress" in node.props,
    ).props as ITouchableProps<string>;

    act(() => key.onPress?.("1", {} as never));

    const rendered = mockKeyRender.mock.calls.map(([label]) => label);

    expect(rendered).toEqual(["Удалить цифру"]);
  });

  it("disabled блокирует клавиши", () => {
    const pad = mount({ disabled: true, defaultValue: "1" });

    expect(pad.key("1").disabled).toBe(true);
    expect(pad.key("Удалить цифру").disabled).toBe(true);
  });

  it("rightAction стоит на месте удаления, пока код пуст", () => {
    const pad = mount({ rightAction: "Забыли код?" });

    expect(pad.has("Удалить цифру")).toBe(false);
    pad.press("1");
    expect(pad.has("Удалить цифру")).toBe(true);
  });

  it("renderKey заменяет клавиши и набирает через свой onPress", () => {
    const onChange = jest.fn();
    const keys = new Map<string, TPinPadKeyRenderInfo>();

    mount({
      onChange,
      renderKey: info => {
        keys.set(info.digit, info);

        return null;
      },
    });
    act(() => keys.get("7")?.onPress("7"));

    expect(keys.size).toBe(10);
    expect(onChange).toHaveBeenCalledWith("7");
  });

  it("вибрирует при появлении ошибки; haptic={false} отключает", () => {
    const pad = mount({ error: false });

    pad.rerender({ error: "Неверный код" });
    expect(mockTrigger.mock.calls).toEqual([["error"]]);

    mockTrigger.mockClear();
    const silent = mount({ haptic: false, error: true });

    silent.press("1");
    expect(mockTrigger).not.toHaveBeenCalled();
  });
});
