import { CanceledError, HttpError, mapCancelable } from "@shared/lib/http";
import { TokenSession } from "@shared/lib/session";

import type {
  DummyJsonCredentials,
  IDummyJsonAuthApi,
  IDummyJsonSession,
} from "./dummyjson.types";

/**
 * Сессия DummyJSON поверх общего `TokenSession`: только память и реакция на
 * 401, потому что срок жизни токена бэкенд не отдаёт. Своего здесь лишь логин.
 */
export class DummyJsonSession
  extends TokenSession
  implements IDummyJsonSession
{
  private _attempt = 0;
  constructor(private readonly _api: IDummyJsonAuthApi) {
    super({
      isSessionRejected: error =>
        error instanceof HttpError && [400, 401, 403].includes(error.status),
      refresh: async refreshToken => {
        const { data, error } = await _api.refresh(refreshToken);

        if (error) throw error;

        return data;
      },
    });
  }

  login(credentials: DummyJsonCredentials) {
    const attempt = ++this._attempt;
    const owner = this.sessionSignal;

    return mapCancelable(this._api.login(credentials), res => {
      if (owner.aborted || attempt !== this._attempt)
        return { error: new CanceledError() };
      if (res.data) this.setTokens(res.data);

      return res;
    });
  }
}

export const createDummyJsonSession = (
  api: IDummyJsonAuthApi,
): IDummyJsonSession => new DummyJsonSession(api);
