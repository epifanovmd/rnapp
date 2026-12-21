import { type ApiResponse, NetworkError, toCancelable } from "@shared/lib/http";
import type { TokenGrant } from "@shared/lib/session";

import { DummyJsonSession } from "../dummyjson/dummyjson-session";
import { createMainSession } from "../main/main-session";

const result = (response: ApiResponse<TokenGrant>) =>
  toCancelable(Promise.resolve(response), () => {});

describe.each(["main", "dummyjson"])("контракт сессии %s", backend => {
  it("после временного сбоя принудительного обновления повторяет обмен до срока истечения", async () => {
    jest.useFakeTimers();
    const grant = {
      accessToken: "new",
      refreshToken: "rotated",
      ...(backend === "main" ? { sessionId: "same", expiresIn: 3600 } : {}),
    };
    const error = new NetworkError();
    const refresh = jest
      .fn(() => result({ data: grant }))
      .mockImplementationOnce(() => result({ error }));
    let stored: string | null = null;
    const session =
      backend === "main"
        ? createMainSession(
            { refresh },
            {
              getItem: () => stored,
              setItem: (_, token) => {
                stored = token;
              },
              removeItem: () => {
                stored = null;
              },
              getAllKeys: () => [],
            },
          )
        : new DummyJsonSession({ refresh, login: jest.fn() });

    try {
      session.setTokens({
        ...grant,
        accessToken: "old",
        refreshToken: "before",
      });
      const owner = session.sessionSignal;

      await expect(session.refreshToken()).rejects.toBe(error);
      expect(session.accessToken).toBe("old");
      await jest.advanceTimersByTimeAsync(10000);
      expect(refresh).toHaveBeenCalledTimes(2);
      expect(session.accessToken).toBe("new");
      expect(owner.aborted).toBe(false);
      session.clear();
      expect(owner.aborted).toBe(true);
      await jest.advanceTimersByTimeAsync(3600000);
      expect(refresh).toHaveBeenCalledTimes(2);
    } finally {
      session.dispose();
      jest.useRealTimers();
    }
  });
});
