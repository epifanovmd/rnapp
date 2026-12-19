import { IMainApi } from "@shared/api";
import type { AuditEventDto } from "@shared/api/gen/main/model";
import { FeedHolder } from "@shared/lib/holders";
import { injectable } from "inversify";
import { makeAutoObservable } from "mobx";

import { IAuditStore } from "./types";

const PAGE_SIZE = 20;

@injectable()
export class AuditStore implements IAuditStore {
  public eventsHolder = new FeedHolder<AuditEventDto>({
    keyExtractor: event => event.id,
    pageSize: PAGE_SIZE,
    queryFn: ({ cursor, limit, signal }) =>
      this._api.getMyAudit({ cursor: cursor ?? undefined, limit }, { signal }),
  });

  constructor(@IMainApi() private _api: IMainApi) {
    makeAutoObservable(this, {}, { autoBind: true });
  }

  get events() {
    return this.eventsHolder.items;
  }

  async load() {
    await this.eventsHolder.load();
  }

  async refresh() {
    await this.eventsHolder.refresh();
  }

  async loadMore() {
    await this.eventsHolder.loadMore();
  }

  prepend(event: AuditEventDto) {
    // До первой загрузки лента пустая — событие придёт вместе с ней. Во время
    // загрузки и обновления холдер сохранит событие после ответа.
    if (this.eventsHolder.isIdle) return;

    this.eventsHolder.prependIfNotExists(event.id, event);
  }

  reset() {
    this.eventsHolder.reset();
  }
}
