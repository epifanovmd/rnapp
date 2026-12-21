import { IAuthSessionGuard } from "@shared/lib/contracts";
import { CollectionHolder, KeyedMutationHolder } from "@shared/lib/holders";
import { createModelMapper } from "@shared/lib/models";
import { injectable } from "inversify";
import { action, makeAutoObservable } from "mobx";

import { SessionModel } from "./session-model";
import {
  type IDeviceSession,
  ISessionsApi,
  ISessionStore,
} from "./session-types";

/** Сервер отдаёт сессии страницами; у пользователя их немного — хватает одной. */
const SESSIONS_LIMIT = 100;

/** `sessionId` события, когда завершены все сессии пользователя. */
const ALL_SESSIONS = "all";

@injectable()
export class SessionStore implements ISessionStore {
  /** Растёт при `reset`: итог команды прежнего пользователя не применяется. */
  private _generation = 0;
  public sessionsHolder = new CollectionHolder<IDeviceSession>({
    keyExtractor: s => s.id,
  });
  public terminateMutation = new KeyedMutationHolder<string, void>({
    keyOf: id => id,
    mutationFn: (id, { signal }) => this._api.terminateSession(id, { signal }),
    onSuccess: (_, id) => this.sessionsHolder.removeItem(id),
  });

  private _toModels = createModelMapper<IDeviceSession, SessionModel>(
    s => s.id,
    s => new SessionModel(s),
  );

  constructor(
    @ISessionsApi() private _api: ISessionsApi,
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
    const generation = this._generation;
    const res = await this._api.terminateOtherSessions();

    if (!res.error && generation === this._generation) await this.load();

    return res;
  }

  handleNewSession(session: IDeviceSession) {
    this.sessionsHolder.appendIfNotExists(session.id, session);
  }

  reset() {
    this._generation++;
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
