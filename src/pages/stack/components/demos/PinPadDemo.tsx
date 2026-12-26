import { useNotifications } from "@shared/lib/notifications";
import { IconButton, PinPad, Segmented, Text, Touchable } from "@shared/ui";
import React, { FC, memo, useCallback, useEffect, useState } from "react";
import { StyleSheet } from "react-native";

import { DemoScreen } from "./DemoScreen";

const VALID_PIN = "1234";
const CHECK_DURATION = 500;
const ERROR_DURATION = 900;

const VIEWS = [
  { label: "Обычный", value: "default" },
  { label: "Свой вид", value: "custom" },
];

type TStatus = "idle" | "checking" | "error";

const styles = StyleSheet.create({
  key: {
    borderRadius: 16,
  },
  dot: {
    width: 28,
    height: 6,
  },
});

const CUSTOM_VIEW = {
  keySize: 64,
  rowGap: 8,
  columnGap: 8,
  keyStyle: styles.key,
  dotStyle: styles.dot,
};

/** PinPad: проверка кода с паузой, ошибка со сбросом, действия по краям, свой вид. */
export const PinPadDemo: FC = memo(() => {
  const [pin, setPin] = useState("");
  const [status, setStatus] = useState<TStatus>("idle");
  const [view, setView] = useState("default");
  const toast = useNotifications();

  const handleComplete = useCallback(() => setStatus("checking"), []);

  useEffect(() => {
    if (status === "idle") return;

    const timer = setTimeout(
      () => {
        if (status === "checking" && pin !== VALID_PIN) {
          setStatus("error");

          return;
        }
        if (status === "checking") toast.success("Код верный");
        setPin("");
        setStatus("idle");
      },
      status === "checking" ? CHECK_DURATION : ERROR_DURATION,
    );

    return () => clearTimeout(timer);
  }, [toast, pin, status]);

  return (
    <DemoScreen>
      <Segmented options={VIEWS} value={view} onValueChange={setView} />
      <PinPad
        {...(view === "custom" ? CUSTOM_VIEW : undefined)}
        title={"Введите код-пароль"}
        description={`Верный код — ${VALID_PIN}`}
        value={pin}
        onChange={setPin}
        onComplete={handleComplete}
        disabled={status !== "idle"}
        error={status === "error" ? "Неверный код" : undefined}
        rightAction={
          <Touchable onPress={() => toast.info("Восстановление кода")}>
            <Text textStyle={"Caption_M3"} textAlign={"center"}>
              {"Забыли\nкод?"}
            </Text>
          </Touchable>
        }
        leftAction={
          <IconButton
            name={"fingerprint"}
            size={32}
            accessibilityLabel={"Войти по биометрии"}
            onPress={() => toast.info("Запрос биометрии")}
          />
        }
      />
    </DemoScreen>
  );
});
