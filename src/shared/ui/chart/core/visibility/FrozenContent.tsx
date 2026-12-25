import React, { FC, memo, PropsWithChildren } from "react";

interface FrozenContentProps {
  /** Не обновлять содержимое: остаётся последнее показанное. */
  frozen: boolean;
}

/** Содержимое, чьи обновления можно приостановить. */
export const FrozenContent: FC<PropsWithChildren<FrozenContentProps>> = memo(
  ({ children }) => <>{children}</>,
  (_, next) => next.frozen,
);
