import { createInjectDecorator } from "@shared/lib/di";
import { HttpError } from "@shared/lib/http";
import {
  ITokenSession,
  PersistentTokenStorage,
  TokenSession,
} from "@shared/lib/session";
import type { IStorageService } from "@shared/lib/storage";

import type { IMainAuthApi } from "./main-auth.api";
import { mainTokensSchema } from "./main-tokens";

/** DI-токен сессии основного бэкенда; её же получает сокет. */
export const IMainSession =
  createInjectDecorator<ITokenSession>("IMainSession");

const REFRESH_TOKEN_KEY = "app:refresh_token";

/** Запас до истечения access-токена, при котором пора обновляться. */
const REFRESH_BUFFER_SECONDS = 60;

/** Сессии нет, только если бэкенд отклонил учётные данные; сеть, таймаут, 5xx и 429 — временные. */
const isSessionRejected = (error: unknown): boolean =>
  error instanceof HttpError && [400, 401, 403].includes(error.status);

/**
 * Сессия основного бэкенда: refresh-токен переживает перезапуск, access живёт
 * в памяти и обновляется заранее по `expiresIn` из ответа. Доменное состояние
 * авторизации живёт в `entities/auth`.
 */
export const createMainSession = (
  api: IMainAuthApi,
  storage: IStorageService,
): ITokenSession =>
  new TokenSession({
    storage: new PersistentTokenStorage(storage, { key: REFRESH_TOKEN_KEY }),
    refreshBufferSeconds: REFRESH_BUFFER_SECONDS,
    isSessionRejected,
    refresh: async refreshToken => {
      const { data, error } = await api.refresh(refreshToken);

      if (error) throw error;

      const tokens = mainTokensSchema.safeParse(data);

      if (!tokens.success)
        throw new Error("Некорректный ответ обновления сессии");

      return tokens.data;
    },
  });
