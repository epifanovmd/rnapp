import { IAuthSessionGuard } from "@shared/lib/contracts";
import type { ITokenSession } from "@shared/lib/session";
import { injectable } from "inversify";

import { IAuthSession, IAuthStore } from "../model/types";

@injectable()
export class AuthSessionGuard implements IAuthSessionGuard {
  constructor(
    @IAuthStore() private _authStore: IAuthStore,
    @IAuthSession() private _session: ITokenSession,
  ) {}

  isCurrentSession(sessionId: string): boolean {
    return this._session.sessionId === sessionId;
  }

  signOut(): void {
    this._authStore.signOut();
  }
}
