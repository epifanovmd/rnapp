import { createInjectDecorator } from "@shared/lib/di";
import { CollectionHolder, KeyedMutationHolder } from "@shared/lib/holders";
import { ApiError, ApiResponse, type RequestOptions } from "@shared/lib/http";

export interface IDeviceSession {
  id: string;
  userId: string;
  deviceName: string | null;
  deviceType: string | null;
  ip: string | null;
  userAgent: string | null;
  lastActiveAt: string;
  expiresAt: string;
  createdAt: string;
}

/** Эндпоинты сессий устройства, которые нужны стору. */
export interface ISessionsApi {
  getSessions(
    params: { limit: number },
    options: RequestOptions,
  ): Promise<ApiResponse<{ items: IDeviceSession[] }>>;
  terminateSession(
    id: string,
    options: RequestOptions,
  ): Promise<ApiResponse<void>>;
  terminateOtherSessions(): Promise<ApiResponse<void>>;
}
export const ISessionsApi = createInjectDecorator<ISessionsApi>("ISessionsApi");

export const ISessionStore =
  createInjectDecorator<ISessionStore>("ISessionStore");

export interface ISessionStore {
  sessionsHolder: CollectionHolder<IDeviceSession>;
  terminateMutation: KeyedMutationHolder<string>;

  sessions: IDeviceSession[];
  isLoading: boolean;

  load(): Promise<void>;
  terminateSession(sessionId: string): Promise<void>;
  /** Завершить все сессии, кроме текущей; ошибку показывает потребитель. */
  terminateOtherSessions(): Promise<ApiResponse<void, ApiError>>;

  /** Сбросить список сессий (выход: следующий вход — возможно, другой человек). */
  reset(): void;

  handleNewSession(session: IDeviceSession): void;
  handleSessionTerminated(sessionId: string): void;
}
