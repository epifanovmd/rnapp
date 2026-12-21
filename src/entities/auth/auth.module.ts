import { IMainApi, IMainSession } from "@shared/api";
import { IAuthSessionGuard } from "@shared/lib/contracts";
import { ContainerModule } from "inversify";

import { createMainAuth } from "./api/main-auth";
import { AuthSessionGuard } from "./api/session-guard";
import { AuthStore } from "./model/store";
import { IAuthApi, IAuthSession, IAuthStore } from "./model/types";

/**
 * Доменный слой авторизации: статус, 2FA, guard. Токены и их обновление —
 * инфраструктура бэкенда (`IMainSession` в `shared/api/main`).
 */
export const authModule = new ContainerModule(({ bind }) => {
  bind(IAuthApi.Tid)
    .toDynamicValue(ctx => createMainAuth(ctx.get(IMainApi.Tid)))
    .inSingletonScope();
  bind(IAuthSession.Tid).toService(IMainSession.Tid);
  bind(IAuthSessionGuard.Tid).to(AuthSessionGuard).inSingletonScope();
  bind(IAuthStore.Tid).to(AuthStore).inSingletonScope();
});
