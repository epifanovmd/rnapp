import { createElement } from "react";
import TestRenderer, { act } from "react-test-renderer";

import { IUseCodeValueOptions, useCodeValue } from "../use-code-value";

type TResult = ReturnType<typeof useCodeValue>;

interface IProbeProps {
  options: IUseCodeValueOptions;
  onResult: (result: TResult) => void;
}

const Probe = ({ options, onResult }: IProbeProps) => {
  onResult(useCodeValue(options));

  return null;
};

const render = (options: IUseCodeValueOptions) => {
  let current!: TResult;
  const onResult = (result: TResult) => {
    current = result;
  };
  let renderer!: TestRenderer.ReactTestRenderer;

  act(() => {
    renderer = TestRenderer.create(createElement(Probe, { options, onResult }));
  });

  return {
    get value() {
      return current[0];
    },
    update: (...updaters: ((previous: string) => string)[]) =>
      act(() => {
        updaters.forEach(updater => current[1](updater));
      }),
    rerender: (next: IUseCodeValueOptions) =>
      act(() => {
        renderer.update(createElement(Probe, { options: next, onResult }));
      }),
  };
};

const add = (digit: string) => (previous: string) => previous + digit;

beforeEach(() => {
  jest.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => jest.restoreAllMocks());

describe("useCodeValue", () => {
  it("нажатия подряд до ререндера не теряются", () => {
    const onChange = jest.fn();
    const hook = render({ length: 4, onChange });

    hook.update(add("1"), add("2"), add("3"));

    expect(hook.value).toBe("123");
    expect(onChange.mock.calls.map(([v]) => v)).toEqual(["1", "12", "123"]);
  });

  it("onComplete — один раз на код, после onChange", () => {
    const calls: string[] = [];
    const hook = render({
      length: 2,
      onChange: v => calls.push(`change:${v}`),
      onComplete: v => calls.push(`complete:${v}`),
    });

    hook.update(() => "12");
    hook.update(() => "12");

    expect(calls).toEqual(["change:12", "complete:12"]);
  });

  it("исправленный код завершается снова", () => {
    const onComplete = jest.fn();
    const hook = render({ length: 2, onComplete });

    hook.update(() => "12");
    hook.update(() => "1");
    hook.update(() => "13");

    expect(onComplete.mock.calls.map(([v]) => v)).toEqual(["12", "13"]);
  });

  it("управляемый: после сброса извне набор начинается заново", () => {
    const onChange = jest.fn();
    const hook = render({ length: 4, value: "123", onChange });

    hook.rerender({ length: 4, value: "", onChange });
    hook.update(add("7"));

    expect(onChange).toHaveBeenLastCalledWith("7");
  });
});
