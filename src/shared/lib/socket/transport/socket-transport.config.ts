import { createInjectDecorator } from "@shared/lib/di";

/** Поведение транспорта, зависящее от платформы. */
export interface ISocketTransportConfig {
  /**
   * Через сколько в фоне отключать сокет, мс; `null` — не отключать. В
   * мобильном приложении live-события в фоне не нужны и тратят батарею; во
   * вкладке браузера соединение остаётся.
   */
  backgroundSuspendMs: number | null;
  /** Сколько ждать `pong` на проверочный `ping`, мс. */
  probeTimeoutMs: number;
  /**
   * Сколько после подключения не проверять соединение, мс: сервер начинает
   * отвечать на `ping` не сразу, а свежее соединение заведомо живо.
   */
  probeGraceMs: number;
  /** Сколько ждать подтверждения сервера по умолчанию, мс. */
  ackTimeoutMs: number;
}

export const DEFAULT_SOCKET_TRANSPORT_CONFIG: ISocketTransportConfig = {
  backgroundSuspendMs: null,
  probeTimeoutMs: 5_000,
  probeGraceMs: 10_000,
  ackTimeoutMs: 5_000,
};

export const ISocketTransportConfig = createInjectDecorator<
  Partial<ISocketTransportConfig>
>("ISocketTransportConfig");
