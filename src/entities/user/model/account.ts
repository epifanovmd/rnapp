import { createInjectDecorator } from "@shared/lib/di";
import type { ApiResponse, RequestOptions } from "@shared/lib/http";

export type KnownRole = "admin" | "user" | "guest";
type PrivacyLevel = "everyone" | "contacts" | "nobody";
export interface IPrivacySettings {
  showAvatar: PrivacyLevel;
  showLastOnline: PrivacyLevel;
  showPhone: PrivacyLevel;
}
export interface IProfile {
  id: string;
  userId: string;
  firstName: string | null;
  lastName: string | null;
  gender: string | null;
  birthDate: string | null;
  locale: string | null;
  createdAt: string;
  updatedAt: string;
  lastOnline: string | null;
  avatar?: { id: string; url: string | null; thumbnailUrl: string | null };
  user?: IAccount;
}
export interface IAccount {
  id: string;
  email: string | null;
  emailVerified?: boolean;
  phone: string | null;
  username: string | null;
  profile?: IProfile;
  roles: { name: string; permissions: { name: string }[] }[];
  directPermissions: { name: string }[];
  createdAt: string;
  updatedAt: string;
}
export type ProfilePatch = Partial<
  Pick<IProfile, "firstName" | "lastName" | "gender" | "birthDate" | "locale">
> & { avatarId?: string | null };
type Result<T> = Promise<ApiResponse<T>>;
export interface IAccountApi {
  getMyUser(options: RequestOptions): Result<IAccount>;
  getPrivacySettings(options: RequestOptions): Result<IPrivacySettings>;
  updateMyProfile(
    body: ProfilePatch,
    options?: RequestOptions,
  ): Result<IProfile>;
  updatePrivacySettings(
    body: Partial<IPrivacySettings>,
    options?: RequestOptions,
  ): Result<IPrivacySettings>;
  setUsername(
    body: { username: string },
    options?: RequestOptions,
  ): Result<IAccount>;
  updateMyUser(
    body: { email: string },
    options?: RequestOptions,
  ): Result<IAccount>;
  confirmEmailChange(
    body: { code: string },
    options?: RequestOptions,
  ): Result<IAccount>;
  changePassword(
    body: { currentPassword: string; newPassword: string },
    options?: RequestOptions,
  ): Result<void>;
  requestVerifyEmail(options?: RequestOptions): Result<void>;
  verifyEmail(body: { code: string }, options?: RequestOptions): Result<void>;
  deleteMyUser(
    body: { password: string },
    options?: RequestOptions,
  ): Result<void>;
}
export const IAccountApi = createInjectDecorator<IAccountApi>("IAccountApi");
