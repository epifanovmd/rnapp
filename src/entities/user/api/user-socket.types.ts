import type {
  PrivacySettingsDto,
  PublicProfileDto,
  SessionDto,
} from "@shared/api/gen/main/model";
import { createInjectDecorator } from "@shared/lib/di";

export interface UserUsernameChangedPayload {
  userId: string;
  username: string | null;
}

export interface UserEmailChangedPayload {
  email: string;
}

export interface UserEmailVerifiedPayload {
  verified: boolean;
}

export interface UserPasswordChangedPayload {
  userId: string;
  method: "change" | "reset";
}

export interface UserPrivilegesChangedPayload {
  roles: string[];
  permissions: string[];
}

export interface SessionTerminatedPayload {
  sessionId: string;
}

export interface UserSocketHandlers {
  onProfileUpdated?: (data: PublicProfileDto) => void;
  onUsernameChanged?: (data: UserUsernameChangedPayload) => void;
  onEmailVerified?: (data: UserEmailVerifiedPayload) => void;
  onEmailChanged?: (data: UserEmailChangedPayload) => void;
  onPrivilegesChanged?: (data: UserPrivilegesChangedPayload) => void;
  onPrivacyChanged?: (data: PrivacySettingsDto) => void;
  onNewSession?: (data: SessionDto) => void;
  onSessionTerminated?: (data: SessionTerminatedPayload) => void;
  onPasswordChanged?: (data: UserPasswordChangedPayload) => void;
  /**
   * Подключение после подписки — первое или повторное (с подпиской на профиль —
   * после её подтверждения): события до него не доставлены, данные перечитать.
   */
  onResync?: () => void;
}

export const IUserSocketService =
  createInjectDecorator<IUserSocketService>("IUserSocketService");

export interface IUserSocketService {
  subscribe(handlers: UserSocketHandlers): () => void;
}
