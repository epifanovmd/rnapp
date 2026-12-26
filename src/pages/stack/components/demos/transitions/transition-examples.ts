import type { TStackTransition } from "@shared/lib/navigation";

export interface ITransitionExample {
  transition: TStackTransition;
  description: string;
}

export const TRANSITION_EXAMPLES: ITransitionExample[] = [
  {
    transition: "slide",
    description: "Сдвиг справа, прежний экран уходит следом — по умолчанию",
  },
  {
    transition: "depth",
    description: "Сдвиг справа, прежний экран уменьшается и темнеет",
  },
  {
    transition: "rise",
    description: "Подъём снизу, закрывается свайпом вниз от шапки",
  },
  { transition: "zoom", description: "Проявление с увеличением" },
  { transition: "fadeShift", description: "Короткий сдвиг с проявлением" },
];
