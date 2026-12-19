import { IMainApi } from "@shared/api";
import type { SessionDto } from "@shared/api/gen/main/model";
import { IAuthSessionGuard } from "@shared/lib/contracts";
import { CollectionHolder, MutationHolder } from "@shared/lib/holders";
import { createModelMapper } from "@shared/lib/models";
import { injectable } from "inversify";
import { action, makeAutoObservable } from "mobx";

import { SessionModel } from "./session-model";
import { ISessionStore } from "./session-types";

/** Сервер отдаёт сессии страницами; у пользователя их немного — хватает одной. */
const SESSIONS_LIMIT = 100;

/** `sessionId` события, когда завершены все сессии пользователя. */
const ALL_SESSIONS = "all";

@injectable()
export class SessionStore implements ISessionStore {
  public sessionsHolder = new CollectionHolder<SessionDto>({
    keyExtractor: s => s.id,
  });
  public terminateMutation = new MutationHolder<string, void>({
    mutationFn: (id, { signal }) => this._api.terminateSession(id, { signal }),
    onSuccess: (_, id) => this.sessionsHolder.removeItem(id),
  });

  private _toModels = createModelMapper<SessionDto, SessionModel>(
    s => s.id,
    s => new SessionModel(s),
  );

  constructor(
    @IMainApi() private _api: IMainApi,
    @IAuthSessionGuard() private _authGuard: IAuthSessionGuard,
  ) {
    makeAutoObservable(
      this,
      { handleSessionTerminated: action },
      { autoBind: true },
    );
  }

  get sessions() {
    return this.sessionsHolder.items;
  }

  get sessionModels() {
    return this._toModels(this.sessionsHolder.items);
  }

  get isLoading() {
    return this.sessionsHolder.isLoading;
  }

  async load() {
    await this.sessionsHolder.fromApi(
      ({ signal }) =>
        this._api.getSessions({ limit: SESSIONS_LIMIT }, { signal }),
      page => page.items,
    );
  }

  async terminateSession(sessionId: string) {
    await this.terminateMutation.mutate(sessionId);
  }

  async terminateOtherSessions() {
    const res = await this._api.terminateOtherSessions();

    if (!res.error) await this.load();

    return res;
  }

  handleNewSession(session: SessionDto) {
    this.sessionsHolder.appendIfNotExists(session.id, session);
  }

  reset() {
    this.sessionsHolder.reset();
    this.terminateMutation.reset();
  }

  handleSessionTerminated(sessionId: string) {
    this.sessionsHolder.removeItem(sessionId);

    // Завершена текущая сессия или все сразу (аккаунт удалён) — выход.
    if (
      sessionId === ALL_SESSIONS ||
      this._authGuard.isCurrentSession(sessionId)
    ) {
      this._authGuard.signOut();
    }
  }
}
