import { createDisposer } from "@shared/lib/di";
import { ISocketTransport } from "@shared/lib/socket";
import { injectable } from "inversify";

import {
  IUserSocketService,
  SessionTerminatedPayload,
  UserEmailChangedPayload,
  UserEmailVerifiedPayload,
  UserPasswordChangedPayload,
  UserPrivilegesChangedPayload,
  UserSocketHandlers,
  UserUsernameChangedPayload,
} from "./user-socket.types";

/**
 * Попыток войти в комнату профиля за одно подключение: сервер начинает слушать
 * `profile:subscribe` не сразу после подключения, первая попытка может остаться
 * без ответа.
 */
const PROFILE_JOIN_ATTEMPTS = 3;
const PROFILE_ACK_TIMEOUT_MS = 2_000;

@injectable()
export class UserSocketService implements IUserSocketService {
  constructor(@ISocketTransport() private _transport: ISocketTransport) {}

  subscribe(handlers: UserSocketHandlers): () => void {
    const disposers = createDisposer();
    let isActive = true;

    disposers.add(() => {
      isActive = false;
      this._transport.setSubscriptionFailure("profile", false);
    });

    if (handlers.onProfileUpdated) {
      const { onResync } = handlers;

      let version = 0;
      const join = () => {
        const request = ++version;
        const active = () => isActive && request === version;

        this._joinProfile(active).then(joined => {
          if (!active()) return;
          this._transport.setSubscriptionFailure("profile", !joined);
          onResync?.();
        });
      };

      if (this._transport.state.status === "connected") join();
      disposers.add(
        this._transport.onDisconnect(() => {
          version++;
        }),
        this._transport.onConnect(join),
        this._transport.on("profile:updated", handlers.onProfileUpdated),
      );
    } else if (handlers.onResync) {
      disposers.add(this._transport.onConnect(handlers.onResync));
    }
    if (handlers.onUsernameChanged) {
      disposers.add(
        this._transport.on<[UserUsernameChangedPayload]>(
          "user:username-changed",
          handlers.onUsernameChanged,
        ),
      );
    }
    if (handlers.onEmailVerified) {
      disposers.add(
        this._transport.on<[UserEmailVerifiedPayload]>(
          "user:email-verified",
          handlers.onEmailVerified,
        ),
      );
    }
    if (handlers.onEmailChanged) {
      disposers.add(
        this._transport.on<[UserEmailChangedPayload]>(
          "user:email-changed",
          handlers.onEmailChanged,
        ),
      );
    }
    if (handlers.onPrivilegesChanged) {
      disposers.add(
        this._transport.on<[UserPrivilegesChangedPayload]>(
          "user:privileges-changed",
          handlers.onPrivilegesChanged,
        ),
      );
    }
    if (handlers.onPrivacyChanged) {
      disposers.add(
        this._transport.on(
          "profile:privacy-changed",
          handlers.onPrivacyChanged,
        ),
      );
    }
    if (handlers.onNewSession) {
      disposers.add(this._transport.on("session:new", handlers.onNewSession));
    }
    if (handlers.onSessionTerminated) {
      disposers.add(
        this._transport.on<[SessionTerminatedPayload]>(
          "session:terminated",
          handlers.onSessionTerminated,
        ),
      );
    }
    if (handlers.onPasswordChanged) {
      disposers.add(
        this._transport.on<[UserPasswordChangedPayload]>(
          "user:password-changed",
          handlers.onPasswordChanged,
        ),
      );
    }

    return disposers.dispose;
  }

  /** Вход в комнату профиля; без ответа — повтор, пока соединение живо. */
  private async _joinProfile(active: () => boolean): Promise<boolean> {
    for (let attempt = 0; attempt < PROFILE_JOIN_ATTEMPTS; attempt++) {
      if (!active() || this._transport.state.status !== "connected")
        return false;

      try {
        const ack = await this._transport.emitWithAck<{ ok: boolean }>(
          "profile:subscribe",
          undefined,
          { timeoutMs: PROFILE_ACK_TIMEOUT_MS },
        );

        // `ok: false` — сервер отказал (лимит, схема): повтор не поможет.
        return ack?.ok === true;
      } catch {
        // Ответа нет — сервер ещё не слушает событие: следующая попытка.
      }
    }

    return false;
  }
}
