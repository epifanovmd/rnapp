import React from "react";
import { act, create } from "react-test-renderer";

import type { ISkeletonProps } from "../../skeleton";
import { resolveSkeletonSize } from "../../skeleton/skeleton-size";
import { ImageSkeleton } from "../ImageSkeleton";

const mockSkeletonProps: ISkeletonProps[] = [];

jest.mock("../../skeleton", () => ({
  Skeleton: (props: ISkeletonProps) => {
    mockSkeletonProps.push(props);

    return null;
  },
}));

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

describe("ImageSkeleton", () => {
  it("заполняет контейнер Image по ширине и высоте", () => {
    act(() => {
      create(<ImageSkeleton />);
    });

    const props = mockSkeletonProps[mockSkeletonProps.length - 1];

    expect(resolveSkeletonSize(props)).toEqual({
      width: "100%",
      height: "100%",
    });
  });
});
