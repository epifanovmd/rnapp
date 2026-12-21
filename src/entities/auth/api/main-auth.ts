import { type IMainApi, mainTokensSchema } from "@shared/api";
import { type ApiResponse, UnknownApiError } from "@shared/lib/http";
import { z } from "zod";

import type { AuthResult, IAuthApi } from "../model/types";

const loginResult = z.union([
  z.object({
    require2FA: z.literal(true),
    twoFactorToken: z.string().min(1),
    twoFactorHint: z.string().optional(),
  }),
  z.object({
    require2FA: z.literal(false).optional(),
    tokens: mainTokensSchema,
  }),
]);
const decode = async (
  pending: Promise<ApiResponse<unknown>>,
): Promise<ApiResponse<AuthResult>> => {
  const response = await pending;

  if (response.error) return response;
  const result = loginResult.safeParse(response.data);

  return result.success
    ? { data: result.data }
    : { error: new UnknownApiError("Некорректный ответ авторизации") };
};

export const createMainAuth = (api: IMainApi): IAuthApi => ({
  signIn: (input, signal) =>
    decode(api.signIn(input, { signal, notifyErrors: false })),
  signUp: (input, signal) =>
    decode(api.signUp(input, { signal, notifyErrors: false })),
  verify2FA: (input, signal) =>
    decode(api.verify2FA(input, { signal, notifyErrors: false })),
  signOut: token =>
    api.signOut({
      auth: false,
      notifyErrors: false,
      timeout: 5000,
      headers: token ? { Authorization: "Bearer " + token } : {},
    }),
  signOutAll: () => api.signOutAll(),
  enable2FA: input => api.enable2FA(input),
  disable2FA: input => api.disable2FA(input),
});
