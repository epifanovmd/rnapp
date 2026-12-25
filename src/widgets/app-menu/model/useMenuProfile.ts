import { IUserStore } from "@entities/user";
import { comparer, computed } from "mobx";
import { useMemo } from "react";

export interface IMenuProfile {
  displayName: string;
  subtitle?: string;
  avatarUrl?: string;
}

/**
 * Профиль для меню и его шапки (читать в observer-компоненте). Сравнивается по
 * содержимому: перечитанный пользователь с теми же данными меню не перерисовывает.
 */
export const useMenuProfile = (): IMenuProfile => {
  const userStore = IUserStore.useInstance();

  return useMemo(
    () =>
      computed<IMenuProfile>(
        () => {
          const { model } = userStore;

          return {
            displayName: model?.displayName ?? "",
            subtitle: model?.login ?? undefined,
            avatarUrl: model?.avatarUrl,
          };
        },
        { equals: comparer.structural },
      ),
    [userStore],
  ).get();
};
