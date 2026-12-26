import React from "react";
import { useForm, UseFormReturn } from "react-hook-form";
import { act, create } from "react-test-renderer";

import type { IOtpInputProps } from "../../../otp-input";
import { OtpFormField } from "../OtpFormField";

interface IForm {
  code: string;
}

let mockProps: IOtpInputProps;

jest.mock("../../../otp-input", () => ({
  OtpInput: (props: IOtpInputProps) => {
    mockProps = props;

    return null;
  },
}));
jest.mock("../../../button", () => ({}));
jest.mock("../../../text", () => ({}));

let form: UseFormReturn<IForm>;

const Harness = ({ onValueChange }: { onValueChange?: () => void }) => {
  form = useForm<IForm>({ defaultValues: { code: "" } });

  return (
    <OtpFormField<IForm>
      name={"code"}
      control={form.control}
      rules={{ minLength: { value: 4, message: "Введите код полностью" } }}
      onValueChange={onValueChange}
    />
  );
};

beforeEach(() => {
  jest.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => jest.restoreAllMocks());

describe("OtpFormField", () => {
  it("пишет ввод в форму и возвращает его в поле", () => {
    const onValueChange = jest.fn();

    act(() => {
      create(<Harness onValueChange={onValueChange} />);
    });
    act(() => mockProps.onChangeText?.("12"));

    expect(form.getValues("code")).toBe("12");
    expect(mockProps.value).toBe("12");
    expect(onValueChange).toHaveBeenCalledWith("12");
  });

  it("показывает сообщение ошибки схемы", async () => {
    act(() => {
      create(<Harness />);
    });
    act(() => mockProps.onChangeText?.("12"));
    await act(async () => {
      await form.trigger("code");
    });

    expect(mockProps.error).toBe("Введите код полностью");
  });
});
