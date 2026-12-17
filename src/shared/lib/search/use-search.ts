import {
  RefObject,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { BackHandler, Keyboard, TextInput } from "react-native";
import {
  Easing,
  SharedValue,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

import { shouldCloseOnBlur } from "./search-blur";
import { createSearchQueryDebounce } from "./search-query-debounce";
import { createSearchQueryStore } from "./search-query-store";

export interface IUseSearchOptions {
  /** Задержка `debouncedQuery` после ввода, мс. По умолчанию 250. */
  debounceMs?: number;
  /** Длительность раскрытия и сворачивания поля, мс. По умолчанию 280. */
  duration?: number;
  /** Системная «назад» (Android) закрывает поиск. По умолчанию `true`. */
  closeOnBack?: boolean;
  /** Потеря фокуса без запроса закрывает поиск. По умолчанию `true`. */
  closeOnEmptyBlur?: boolean;
  /** Поиск открыт / закрыт. */
  onActiveChange?: (active: boolean) => void;
}

/**
 * Поиск экрана: запрос, отложенный запрос для фильтрации/сети, режим поиска
 * и прогресс раскрытия поля (UI-поток). Поле и кнопку рисует UI
 * (`NavbarSearchField`, `NavbarSearchButton`), содержимое экрана выбирает по
 * `active`, `hasQuery` и `debouncedQuery`. Ввод не меняет объект контроллера:
 * сам текст читает поле (`useSearchQuery`), экран перерисовывается по паузе
 * ввода, появлению или исчезновению запроса и смене режима.
 */
export interface ISearchController {
  /** Запрос не пуст — без ожидания паузы ввода. */
  hasQuery: boolean;
  /** Текущий текст поля — для обработчиков, не для рендера. */
  getQuery: () => string;
  /** Подписка на каждое изменение текста (`useSearchQuery`). */
  subscribeQuery: (listener: () => void) => () => void;
  /** Запрос после паузы ввода — для фильтрации и запросов в сеть. */
  debouncedQuery: string;
  /** Режим поиска: поле раскрыто. */
  active: boolean;
  /** 0 — поле свёрнуто, 1 — раскрыто. */
  progress: SharedValue<number>;
  /** `active` на UI-потоке — для поведений (шапка, скролл). */
  activeValue: SharedValue<boolean>;
  inputRef: RefObject<TextInput | null>;
  setQuery: (query: string) => void;
  /** Режим поиска; фокус ставит поле (`autoFocus`), когда раскрытие закончилось. */
  open: () => void;
  /** Свернуть поле, очистить запрос, убрать клавиатуру. */
  close: () => void;
  /** Очистить запрос, оставить поиск открытым. */
  clear: () => void;
  /** Поле потеряло фокус: без запроса — закрыть поиск (`closeOnEmptyBlur`). */
  blur: () => void;
}

const EASING = Easing.bezier(0.2, 0.8, 0.2, 1);

/** Контроллер поиска экрана. */
export const useSearch = ({
  debounceMs = 250,
  duration = 280,
  closeOnBack = true,
  closeOnEmptyBlur = true,
  onActiveChange,
}: IUseSearchOptions = {}): ISearchController => {
  const [store] = useState(createSearchQueryStore);
  const [hasQuery, setHasQuery] = useState(false);
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [active, setActive] = useState(false);
  const progress = useSharedValue(0);
  const activeValue = useSharedValue(false);
  const activeRef = useRef(false);
  const inputRef = useRef<TextInput | null>(null);
  const onActiveChangeRef = useRef(onActiveChange);

  onActiveChangeRef.current = onActiveChange;

  const debounce = useMemo(
    () => createSearchQueryDebounce(debounceMs, setDebouncedQuery),
    [debounceMs],
  );

  useEffect(() => debounce.cancel, [debounce]);

  const setQuery = useCallback(
    (next: string) => {
      store.set(next);
      setHasQuery(next.length > 0);
      debounce.push(next);
    },
    [store, debounce],
  );

  const animate = useCallback(
    (target: number) => {
      progress.value = withTiming(target, { duration, easing: EASING });
    },
    [progress, duration],
  );

  const setActiveState = useCallback(
    (next: boolean) => {
      activeRef.current = next;
      activeValue.value = next;
      setActive(next);
      onActiveChangeRef.current?.(next);
      animate(next ? 1 : 0);
    },
    [activeValue, animate],
  );

  const open = useCallback(() => {
    if (!activeRef.current) setActiveState(true);
  }, [setActiveState]);

  const close = useCallback(() => {
    inputRef.current?.blur();
    Keyboard.dismiss();
    setQuery("");
    if (activeRef.current) setActiveState(false);
  }, [setQuery, setActiveState]);

  const blur = useCallback(() => {
    if (activeRef.current && shouldCloseOnBlur(store.get(), closeOnEmptyBlur)) {
      close();
    }
  }, [store, closeOnEmptyBlur, close]);

  const clear = useCallback(() => {
    setQuery("");
    inputRef.current?.focus();
  }, [setQuery]);

  // Android прячет клавиатуру (системная кнопка, «назад» с клавиатурой) без
  // потери фокуса полем — onBlur не приходит; скрытие клавиатуры при пустом
  // запросе — тоже уход из поля.
  useEffect(() => {
    if (!active || !closeOnEmptyBlur) return;

    const subscription = Keyboard.addListener("keyboardDidHide", blur);

    return () => subscription.remove();
  }, [active, closeOnEmptyBlur, blur]);

  useEffect(() => {
    if (!active || !closeOnBack) return;

    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        close();

        return true;
      },
    );

    return () => subscription.remove();
  }, [active, closeOnBack, close]);

  return useMemo(
    () => ({
      hasQuery,
      getQuery: store.get,
      subscribeQuery: store.subscribe,
      debouncedQuery,
      active,
      progress,
      activeValue,
      inputRef,
      setQuery,
      open,
      close,
      clear,
      blur,
    }),
    [
      hasQuery,
      store,
      debouncedQuery,
      active,
      progress,
      activeValue,
      setQuery,
      open,
      close,
      clear,
      blur,
    ],
  );
};
