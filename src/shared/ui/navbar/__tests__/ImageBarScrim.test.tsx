import React from "react";
import { act, create } from "react-test-renderer";

import { ImageBarScrim } from "../ImageBarScrim";

const mockSvgProps: Record<string, unknown>[] = [];

jest.mock("@shared/lib/theme", () => ({
  useTheme: () => ({ colors: { black: "#000000" } }),
}));

jest.mock("react-native-svg", () => {
  const Empty = () => null;

  return {
    __esModule: true,
    default: (props: Record<string, unknown>) => {
      mockSvgProps.push(props);

      return null;
    },
    Defs: Empty,
    LinearGradient: Empty,
    Rect: Empty,
    Stop: Empty,
  };
});

// react-test-renderer предупреждает об устаревании при каждом create — в node-окружении альтернативы ему нет.
const DEPRECATION = "react-test-renderer is deprecated";
const consoleError = console.error;

beforeAll(() => {
  jest.spyOn(console, "error").mockImplementation((...args: unknown[]) => {
    if (typeof args[0] === "string" && args[0].includes(DEPRECATION)) return;
    consoleError(...args);
  });
});

afterAll(() => jest.restoreAllMocks());

describe("ImageBarScrim", () => {
  it("рисуется в координатах viewBox — размер картинки на контур не влияет", () => {
    act(() => {
      create(<ImageBarScrim />);
    });

    // Без viewBox react-native-svg на iOS запоминает контур первого размера:
    // на оттягивании картинка растёт, а затемнение — нет.
    expect(mockSvgProps[0]).toMatchObject({
      viewBox: "0 0 1 1",
      preserveAspectRatio: "none",
    });
  });
});
