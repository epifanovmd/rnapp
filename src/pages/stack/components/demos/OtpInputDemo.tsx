import {
  Col,
  Form,
  FormSubmit,
  IOtpCellRenderInfo,
  OtpFormField,
  OtpInput,
  Text,
  useZodForm,
} from "@shared/ui";
import React, { FC, memo, useCallback, useState } from "react";
import { StyleSheet } from "react-native";
import { z } from "zod";

import { DemoScreen, DemoSection } from "./DemoScreen";

const VALID_CODE = "123456";

const codeSchema = z.object({
  code: z.string().length(4, "Введите 4 цифры"),
});

const renderUnderlineCell = ({ digit, active, error }: IOtpCellRenderInfo) => (
  <Col alignItems={"center"} gap={6} width={32}>
    <Text textStyle={"Title_XXL"}>{digit || " "}</Text>
    <Col
      width={32}
      height={2}
      bg={error ? "danger" : active ? "primary" : "textTertiary"}
    />
  </Col>
);

/** OtpInput: проверка кода, скрытый ввод, форма, состояния, свой вид. */
export const OtpInputDemo: FC = memo(() => {
  const [code, setCode] = useState("");
  const [status, setStatus] = useState<"idle" | "success" | "error">("idle");
  const [submitted, setSubmitted] = useState("");
  const form = useZodForm(codeSchema, { defaultValues: { code: "" } });

  const handleChange = useCallback((value: string) => {
    setCode(value);
    setStatus("idle");
  }, []);
  const handleComplete = useCallback(
    (value: string) => setStatus(value === VALID_CODE ? "success" : "error"),
    [],
  );

  return (
    <DemoScreen>
      <DemoSection
        title={"Код из SMS"}
        description={`Верный код — ${VALID_CODE}; вставка «123-456» тоже работает`}
      >
        <OtpInput
          label={"Код подтверждения"}
          value={code}
          onChangeText={handleChange}
          onComplete={handleComplete}
          error={status === "error" ? "Неверный код" : undefined}
          description={
            status === "success"
              ? "Код принят"
              : "Отправили на +7 900 ···-··-00"
          }
        />
      </DemoSection>

      <DemoSection title={"secure"} description={"Точки вместо цифр"}>
        <OtpInput length={4} secure />
      </DemoSection>

      <DemoSection
        title={"OtpFormField"}
        description={"Схема Zod: ровно 4 цифры"}
      >
        <Form
          form={form}
          onSubmit={values => {
            setSubmitted(values.code);
          }}
          style={styles.form}
        >
          <OtpFormField<z.infer<typeof codeSchema>> name={"code"} length={4} />
          <FormSubmit title={"Отправить"} />
        </Form>
        {!!submitted && (
          <Text color={"textSecondary"}>Отправлено: {submitted}</Text>
        )}
      </DemoSection>

      <DemoSection
        title={"Свой вид"}
        description={"groupSize + cellStyle + gap; ниже — renderCell"}
      >
        <OtpInput groupSize={3} gap={6} cellStyle={styles.roundCell} />
        <OtpInput length={5} gap={16} renderCell={renderUnderlineCell} />
      </DemoSection>

      <DemoSection title={"Состояния"} description={"disabled и error"}>
        <OtpInput defaultValue={"123"} disabled />
        <OtpInput defaultValue={"123"} error />
      </DemoSection>
    </DemoScreen>
  );
});

const styles = StyleSheet.create({
  roundCell: {
    height: 48,
    borderRadius: 24,
  },
  form: {
    gap: 12,
  },
});
