import {
  createContext,
  createElement,
  type ReactNode,
  useContext,
} from "react";

interface IHolderProviderProps<T> {
  value: T;
  children?: ReactNode;
}

/**
 * Типизированный контекст для шаринга холдера по дереву: пара Provider и хук.
 * Каждый вызов — свой контекст, вложенные провайдеры разных холдеров не мешают.
 *
 * ```ts
 * export const [PostsProvider, usePosts] =
 *   createHolderContext<CollectionHolder<PostDto>>("Posts");
 * ```
 */
export const createHolderContext = <T>(name: string) => {
  const Context = createContext<T | null>(null);

  Context.displayName = name;

  const HolderProvider = ({ value, children }: IHolderProviderProps<T>) =>
    createElement(Context.Provider, { value }, children);

  const useHolderContext = (): T => {
    const value = useContext(Context);

    if (value === null) {
      throw new Error(`[${name}] context is used outside of its Provider.`);
    }

    return value;
  };

  return [HolderProvider, useHolderContext] as const;
};
