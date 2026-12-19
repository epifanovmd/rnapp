import { useState } from "react";

/** Экземпляр на жизнь компонента: `factory` вызывается один раз. */
export const useHolder = <T>(factory: () => T): T => useState(factory)[0];
