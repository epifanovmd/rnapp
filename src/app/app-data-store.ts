import { IAuditRealtime, IAuditStore } from "@entities/audit";
import { IAuthStore } from "@entities/auth";
import { IFileRealtime, IFileStore } from "@entities/file";
import { ISessionStore, IUserRealtime, IUserStore } from "@entities/user";
import { ISocketTransport } from "@shared/lib/socket";
import { disposer, InitializeDispose } from "@shared/lib/utils";
import { injectable } from "inversify";
import { makeAutoObservable, reaction } from "mobx";

import { IAppDataStore } from "./app-data-types";

@injectable()
export class AppDataStore implements IAppDataStore {
  constructor(
    @IAuthStore() private _authStore: IAuthStore,
    @ISocketTransport() private _socketTransport: ISocketTransport,
    @IUserStore() private _userStore: IUserStore,
    @IUserRealtime() private _userRealtime: IUserRealtime,
    @IFileStore() private _fileStore: IFileStore,
    @IFileRealtime() private _fileRealtime: IFileRealtime,
    @IAuditStore() private _auditStore: IAuditStore,
    @IAuditRealtime() private _auditRealtime: IAuditRealtime,
    @ISessionStore() private _sessionStore: ISessionStore,
  ) {
    makeAutoObservable(this, {}, { autoBind: true });
  }

  initialize() {
    const socketDisposers = new Set<InitializeDispose>();

    if (this._authStore.isAuthenticated) this._startSession(socketDisposers);

    return [
      reaction(
        // Смена поколения при входе — новая сессия, даже если вход не прерывался.
        () =>
          this._authStore.isAuthenticated ? this._authStore.generation : null,
        (current, previous) => {
          if (previous !== null) this._endSession(socketDisposers);
          if (current !== null) this._startSession(socketDisposers);
        },
      ),
      () => this._stopRealtime(socketDisposers),
    ];
  }

  /** Вход: профиль, сокет и realtime-подписки живут до выхода или dispose. */
  private _startSession(socketDisposers: Set<InitializeDispose>) {
    this._userStore.load();
    socketDisposers.add(this._socketTransport.initialize());
    socketDisposers.add(this._userRealtime.initialize());
    socketDisposers.add(this._fileRealtime.initialize());
    socketDisposers.add(this._auditRealtime.initialize());
  }

  /** Выход: данные прежнего пользователя не переживают его — следующий вход может быть другим человеком. */
  private _endSession(socketDisposers: Set<InitializeDispose>) {
    this._stopRealtime(socketDisposers);
    this._userStore.reset();
    this._sessionStore.reset();
    this._fileStore.reset();
    this._auditStore.reset();
  }

  private _stopRealtime(socketDisposers: Set<InitializeDispose>) {
    disposer(Array.from(socketDisposers));
    socketDisposers.clear();
  }
}
