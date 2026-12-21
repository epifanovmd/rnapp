import { z } from "zod";

/** Пара токенов основного бэкенда: вход, регистрация, 2FA, passkey и обновление. */
export const mainTokensSchema = z.object({
  accessToken: z.string().min(1),
  refreshToken: z.string().min(1),
  sessionId: z.string().min(1),
  expiresIn: z.number().positive(),
});
