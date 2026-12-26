import React from "react";
import { FieldPathByValue, FieldValues } from "react-hook-form";

import { IOtpInputProps, OtpInput } from "../../otp-input";
import { FormField } from "../primitives";
import { FormAdapterProps } from "../types";

export type OtpFormFieldProps<
  TFormData extends FieldValues,
  TName extends FieldPathByValue<TFormData, string | undefined>,
> = FormAdapterProps<TFormData, TName> &
  Omit<IOtpInputProps, "defaultValue" | "error" | "onChangeText" | "value"> & {
    onValueChange?: (value: string) => void;
  };

/** Ввод кода, связанный с RHF и сообщением ошибки схемы. */
export const OtpFormField = <
  TFormData extends FieldValues,
  TName extends FieldPathByValue<TFormData, string | undefined> =
    FieldPathByValue<TFormData, string | undefined>,
>({
  name,
  control,
  rules,
  shouldUnregister,
  defaultValue,
  disabled,
  onBlur,
  onValueChange,
  ...otpInputProps
}: OtpFormFieldProps<TFormData, TName>) => (
  <FormField
    name={name}
    control={control}
    rules={rules}
    shouldUnregister={shouldUnregister}
    defaultValue={defaultValue}
    disabled={disabled}
    render={({ field, fieldState }) => (
      <OtpInput
        {...otpInputProps}
        ref={field.ref}
        disabled={field.disabled}
        error={fieldState.error?.message}
        value={String(field.value ?? "")}
        onBlur={event => {
          field.onBlur();
          onBlur?.(event);
        }}
        onChangeText={value => {
          field.onChange(value);
          onValueChange?.(value);
        }}
      />
    )}
  />
);
