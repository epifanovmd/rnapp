import { SOCKET_BASE_URL } from "@shared/config/env";
import { createSocketProtocol } from "@shared/lib/socket/contract";

/** Код ошибки подключения из `data.code`. */
const errorCode = (error: Error | null): string | undefined => {
  const data = error && "data" in error ? error.data : undefined;

  return typeof data === "object" && data !== null && "code" in data
    ? String(data.code)
    : undefined;
};

/** Протокол сокета основного бэкенда: токен обновляется только при отказе авторизации. */
export const mainSocket = createSocketProtocol({
  url: SOCKET_BASE_URL,
  shouldRefresh: error => !!errorCode(error)?.startsWith("AUTH_"),
});
