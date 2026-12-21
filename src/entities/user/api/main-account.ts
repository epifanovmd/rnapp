import type { IMainApi } from "@shared/api";
import { UnknownApiError } from "@shared/lib/http";
import { z } from "zod";

import type { IAccountApi } from "../model/account";

const access = z.object({
  id: z.string().min(1),
  roles: z.array(
    z.object({
      name: z.string(),
      permissions: z.array(z.object({ name: z.string() })),
    }),
  ),
  directPermissions: z.array(z.object({ name: z.string() })),
});

/** Адаптер main: методы аккаунта как есть, `getMyUser` — с проверкой полей прав. */
export const createMainAccount = (api: IMainApi): IAccountApi => ({
  ...api,
  getMyUser: async options => {
    const result = await api.getMyUser(options);

    if (result.error || access.safeParse(result.data).success) return result;

    return {
      error: new UnknownApiError("Не удалось проверить права пользователя"),
    };
  },
});
