import type { ISessionPlatform } from "./session.types";

export const webSessionPlatform: ISessionPlatform = {
  isActive: () =>
    typeof document === "undefined" || document.visibilityState !== "hidden",
  onWake: listener => {
    if (typeof document === "undefined") return () => {};
    document.addEventListener("visibilitychange", listener);
    window.addEventListener("online", listener);

    return () => {
      document.removeEventListener("visibilitychange", listener);
      window.removeEventListener("online", listener);
    };
  },
  withLock: (name, task) =>
    typeof navigator !== "undefined" && navigator.locks
      ? navigator.locks.request<void>(name, task)
      : task(),
};
