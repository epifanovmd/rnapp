import type { AuditEventDto } from "@shared/api/gen/main/model";
import { ISocketTransport } from "@shared/lib/socket";
import { injectable } from "inversify";

import { IAuditRealtime, IAuditStore } from "./types";

@injectable()
export class AuditRealtime implements IAuditRealtime {
  constructor(
    @ISocketTransport() private _transport: ISocketTransport,
    @IAuditStore() private _store: IAuditStore,
  ) {}

  /** `audit:created` в ленту; после переподключения (обрыв, фон) загруженная лента перечитывается. */
  initialize() {
    const unsubscribe = [
      // Подключение после подписки (первое или после обрыва, фона): события до
      // него не доставлены. Лента уже грузилась (в том числе обновляется
      // сейчас) — перечитать: идущий запрос мог быть собран до подключения.
      this._transport.onConnect(() => {
        if (!this._store.eventsHolder.isIdle) this._store.refresh();
      }),
      this._transport.on<[AuditEventDto]>("audit:created", event =>
        this._store.prepend(event),
      ),
    ];

    return () => unsubscribe.forEach(off => off());
  }
}
