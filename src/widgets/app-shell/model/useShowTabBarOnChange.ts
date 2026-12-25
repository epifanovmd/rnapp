import { useEffect } from "react";

import { useTabBar } from "./tab-bar-context";

/** Смена вкладки возвращает спрятанную панель, не дожидаясь скролла. */
export const useShowTabBarOnChange = (activeIndex: number) => {
  const { show } = useTabBar();

  useEffect(() => {
    show();
  }, [show, activeIndex]);
};
