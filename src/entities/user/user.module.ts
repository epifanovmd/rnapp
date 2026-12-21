import { IMainApi } from "@shared/api";
import { ContainerModule } from "inversify";

import { createMainAccount } from "./api/main-account";
import { UserSocketService } from "./api/user-socket";
import { IUserSocketService } from "./api/user-socket.types";
import { IAccountApi } from "./model/account";
import { UserRealtime } from "./model/realtime";
import { SessionStore } from "./model/session-store";
import { ISessionsApi, ISessionStore } from "./model/session-types";
import { UserStore } from "./model/store";
import { IUserRealtime, IUserStore } from "./model/types";

export const userModule = new ContainerModule(({ bind }) => {
  bind(IAccountApi.Tid)
    .toDynamicValue(ctx => createMainAccount(ctx.get(IMainApi.Tid)))
    .inSingletonScope();
  bind(IUserSocketService.Tid).to(UserSocketService).inSingletonScope();
  bind(ISessionsApi.Tid)
    .toDynamicValue((ctx): ISessionsApi => ctx.get<IMainApi>(IMainApi.Tid))
    .inSingletonScope();
  bind(ISessionStore.Tid).to(SessionStore).inSingletonScope();
  bind(IUserStore.Tid).to(UserStore).inSingletonScope();
  bind(IUserRealtime.Tid).to(UserRealtime).inSingletonScope();
});
