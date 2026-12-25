import {
  type ChartDatum,
  type IChartSeries,
  seriesColor,
} from "@shared/ui/chart";

const range = (count: number) => Array.from({ length: count }, (_, i) => i);

const RU_MONTHS = [
  "Янв",
  "Фев",
  "Мар",
  "Апр",
  "Май",
  "Июн",
  "Июл",
  "Авг",
  "Сен",
  "Окт",
  "Ноя",
  "Дек",
];

const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;
const POINTS_PER_DAY = 8; // каждые 3 часа
const DAYS = 365;

const START_DATE = new Date(2025, 0, 1).getTime();

const formatLabel = (ts: number) => {
  const d = new Date(ts);

  return `${d.getDate()} ${RU_MONTHS[d.getMonth()]}, ${String(d.getHours()).padStart(2, "0")}:00`;
};

/** Внутридневная дневная компонента: выше в середине дня, ниже утром/вечером. */
const intradayPattern = (hour: number) =>
  -Math.cos((hour / 24) * Math.PI * 2) * 12;

const buildRevenueSeries = (): IChartSeries[] => [
  {
    id: "revenue",
    label: "Выручка",
    color: "#10B981",
    data: range(DAYS * POINTS_PER_DAY).map((i): ChartDatum => {
      const day = Math.floor(i / POINTS_PER_DAY);
      const hour = (i % POINTS_PER_DAY) * (24 / POINTS_PER_DAY);

      return {
        x: START_DATE + day * DAY_MS + hour * HOUR_MS,
        y: Math.round(
          480 +
            (day / 30) * 18 + // годовой рост
            Math.sin(day / 30 / 1.8) * 40 + // сезонность
            Math.sin(day / 7) * 8 + // недельные циклы
            intradayPattern(hour) + // внутридневные колебания
            (Math.random() - 0.5) * 20, // шум
        ),
        label: formatLabel(START_DATE + day * DAY_MS + hour * HOUR_MS),
      };
    }),
  },
  {
    id: "expenses",
    label: "Расходы",
    color: "#EF4444",
    data: range(DAYS * POINTS_PER_DAY).map((i): ChartDatum => {
      const day = Math.floor(i / POINTS_PER_DAY);
      const hour = (i % POINTS_PER_DAY) * (24 / POINTS_PER_DAY);

      return {
        x: START_DATE + day * DAY_MS + hour * HOUR_MS,
        y: Math.round(
          320 +
            (day / 30) * 10 +
            Math.cos(day / 30 / 2.2) * 35 +
            Math.cos(day / 5) * 6 +
            intradayPattern(hour + 3) + // смещено относительно выручки
            (Math.random() - 0.5) * 12,
        ),
        label: formatLabel(START_DATE + day * DAY_MS + hour * HOUR_MS),
      };
    }),
  },
];

let revenueSeries: IChartSeries[] | null = null;

/**
 * Ежедневные данные выручки и расходов за 2025 год (8 точек в день): строятся
 * при первом обращении (открытии примера), а не при загрузке модуля.
 */
export const getRevenueSeries = (): IChartSeries[] => {
  revenueSeries ??= buildRevenueSeries();

  return revenueSeries;
};

/** История live-тикера: 10 минут по секунде. */
const LIVE_PRICE_WINDOW = 600;

export const createInitialLivePriceData = (): ChartDatum[] => {
  const points: ChartDatum[] = [];
  let price = 100;

  for (let i = 0; i < LIVE_PRICE_WINDOW; i++) {
    price = Math.max(1, price + (Math.random() - 0.5) * 2);
    points.push({
      x: i,
      y: Math.round(price * 100) / 100,
      label: `${i}s`,
    });
  }

  return points;
};

export const nextLivePriceData = (data: ChartDatum[]): ChartDatum[] => {
  const last = data[data.length - 1];
  const price = Math.max(1, (last.y ?? 0) + (Math.random() - 0.5) * 2);
  const next: ChartDatum = {
    x: last.x + 1,
    y: Math.round(price * 100) / 100,
    label: `${last.x + 1}s`,
  };

  // Скользящее окно фиксированной длины: реальный live-тикер не должен копить
  // историю бесконечно — иначе домен/путь пересчитываются по всё большему
  // числу точек на каждый тик.
  const window = [...data, next];

  return window.length > LIVE_PRICE_WINDOW
    ? window.slice(window.length - LIVE_PRICE_WINDOW)
    : window;
};

/** Задачи за 30 дней: три серии разного масштаба — для легенды с переключением. */
export const TASK_SERIES: IChartSeries[] = [
  { id: "created", label: "Создано", base: 820, amp: 160 },
  { id: "closed", label: "Закрыто", base: 340, amp: 90 },
  { id: "overdue", label: "Просрочено", base: 24, amp: 10 },
].map(({ id, label, base, amp }, index) => ({
  id,
  label,
  color: seriesColor(index),
  data: range(30).map((day): ChartDatum => ({
    x: START_DATE + day * DAY_MS,
    y: Math.round(
      base + Math.sin(day / 4 + index) * amp + (Math.random() - 0.5) * amp,
    ),
  })),
}));

/** Детерминированный генератор (Park–Miller): одинаковые данные на каждом запуске. */
const createRandom = (seed: number) => {
  let state = Math.max(1, Math.floor(seed) % 2147483647);

  return () => {
    state = (state * 16807) % 2147483647;

    return (state - 1) / 2147483646;
  };
};

/**
 * Случайное блуждание из `count` точек с шагом `stepMs` до `end` — большие
 * данные для проверки уровня детализации и зума.
 */
export const createRandomWalk = (
  count: number,
  stepMs: number,
  end: number,
  seed = 1,
): ChartDatum[] => {
  const random = createRandom(seed);
  const start = end - (count - 1) * stepMs;
  const data: ChartDatum[] = new Array(count);
  let value = 100;

  for (let index = 0; index < count; index++) {
    value = Math.max(
      1,
      value + (random() - 0.5) * 2 + Math.sin(index / 500) * 0.05,
    );
    data[index] = {
      x: start + index * stepMs,
      y: Math.round(value * 100) / 100,
    };
  }

  return data;
};

/** Начало суток датчика. */
export const SENSOR_DAY_START = START_DATE;

const SENSOR_STEP = 10 * 60_000;
/** Пропуски связи датчика: `[с, по)` в номерах замеров; у 100 соседи пусты — одиночный замер. */
const SENSOR_GAPS = [
  [30, 44],
  [96, 100],
  [101, 108],
  [125, 126],
];

/** Сутки температуры раз в 10 минут с пропусками. */
export const createSensorSeries = (color: string): IChartSeries => ({
  id: "sensor",
  label: "Температура",
  color,
  data: range(144).map((i): ChartDatum => ({
    x: SENSOR_DAY_START + i * SENSOR_STEP,
    y: SENSOR_GAPS.some(([from, to]) => i >= from && i < to)
      ? null
      : Math.round(
          (21 - Math.cos((i / 144) * Math.PI * 2) * 4 + Math.sin(i / 3)) * 10,
        ) / 10,
  })),
});

/** Выручка (тыс. ₽) по левой оси и конверсия (%) по правой, по дням. */
export const createDualAxisSeries = (
  revenueColor: string,
  conversionColor: string,
): IChartSeries[] => [
  {
    id: "revenue",
    label: "Выручка",
    color: revenueColor,
    data: range(120).map((day): ChartDatum => ({
      x: START_DATE + day * DAY_MS,
      y: Math.round(620 + day * 3 + Math.sin(day / 7) * 140),
    })),
  },
  {
    id: "conversion",
    label: "Конверсия",
    color: conversionColor,
    yAxis: "right",
    data: range(120).map((day): ChartDatum => ({
      x: START_DATE + day * DAY_MS,
      y: Math.round((3.2 + Math.cos(day / 9) * 0.9) * 100) / 100,
    })),
  },
];

/** Заказы по каналам за 180 дней: три серии одного порядка — для столбцов. */
export const ORDER_SERIES: IChartSeries[] = [
  { id: "app", label: "Приложение", base: 120, amp: 40 },
  { id: "site", label: "Сайт", base: 80, amp: 25 },
  { id: "store", label: "Магазин", base: 45, amp: 20 },
].map(({ id, label, base, amp }, index) => ({
  id,
  label,
  color: seriesColor(index),
  data: range(180).map((day): ChartDatum => ({
    x: START_DATE + day * DAY_MS,
    y: Math.round(
      base +
        Math.sin(day / 11 + index) * amp +
        Math.sin((day / 7) * Math.PI * 2) * amp * 0.5,
    ),
  })),
}));

const PROFIT = [12, 18, -6, -14, 9, 22, 31, 17, -4, 11, 26, 35];

/** Прибыль по месяцам, млн ₽: есть и убытки. */
export const createProfitSeries = (color: string): IChartSeries => ({
  id: "profit",
  label: "Прибыль",
  color,
  data: PROFIT.map((y, month) => ({
    x: new Date(2025, month, 1).getTime(),
    y,
  })),
});

/** Суточный размах температуры: `low` — минимум, `y` — максимум. */
export const createTemperatureRange = (color: string): IChartSeries => ({
  id: "range",
  label: "Размах",
  color,
  data: range(90).map((day): ChartDatum => {
    const middle = 8 + Math.sin(day / 14) * 7;

    return {
      x: START_DATE + day * DAY_MS,
      y: Math.round((middle + 4 + Math.sin(day * 1.3) * 1.5) * 10) / 10,
      low: Math.round((middle - 4 - Math.cos(day * 0.9) * 1.5) * 10) / 10,
    };
  }),
});

/** Середина суточного размаха. */
export const createTemperatureMiddle = (
  source: IChartSeries,
  color: string,
): IChartSeries => ({
  id: "middle",
  label: "Средняя",
  color,
  data: source.data.map(({ x, y, low }) => ({
    x,
    y: Math.round((((y ?? 0) + (low ?? 0)) / 2) * 10) / 10,
  })),
});

const round2 = (value: number) => Math.round(value * 100) / 100;

/** Часовые свечи за 1000 часов и объёмы к ним (правая ось). */
export const createCandleSeries = (
  priceColor: string,
  volumeColor: string,
): IChartSeries[] => {
  const random = createRandom(7);
  let close = 100;
  const candles = range(1000).map((hour): ChartDatum => {
    const open = close;

    close = Math.max(20, open + (random() - 0.49) * 3);

    return {
      x: START_DATE + hour * HOUR_MS,
      open: round2(open),
      high: round2(Math.max(open, close) + random() * 1.2),
      low: round2(Math.min(open, close) - random() * 1.2),
      y: round2(close),
    };
  });

  return [
    { id: "price", label: "Цена", color: priceColor, data: candles },
    {
      id: "volume",
      label: "Объём",
      color: volumeColor,
      yAxis: "right",
      data: candles.map(({ x, open = 0, y }) => ({
        x,
        y: Math.round(200 + Math.abs((y ?? 0) - open) * 300 + random() * 150),
        // Направление свечи — для цвета столбца.
        meta: (y ?? 0) >= open ? "up" : "down",
      })),
    },
  ];
};

const HISTORY_PAGE = 30;

/** Месяц шагов по дням: страница 0 — последняя, дальше — старше. */
export const createHistoryPage = (page: number): ChartDatum[] =>
  range(HISTORY_PAGE).map(day => {
    const index = day - page * HISTORY_PAGE;

    return {
      x: START_DATE + index * DAY_MS,
      y: Math.round(
        7000 + Math.sin(index / 4) * 2200 + Math.sin(index * 1.7) * 900,
      ),
    };
  });
