import type { Candle } from '@/domain/types';

import { DAY, dayLabel, minutes, SESSION_OPEN, timeLabel, tradingDaysBefore } from './clock';
import { bridge, hash, normal, seeded } from './random';
import type { MockStock, Timeframe } from './stocks';

type Frame = {
  /** Candles there are at launch. */
  count: number;
  /** Candles the full range holds, which sets the width of one. */
  slots: number;
  /** Deviation of one candle. */
  deviation: number;
  interval: number;
  /** Follows the change, as in "+$4.35 (+2.42%) today". */
  label: string;
  /** Which candles get a time label under the chart. */
  labelAt: readonly number[];
};

export const FRAMES: Record<Timeframe, Frame> = {
  '1D': { count: 33, slots: 39, deviation: 0.0024, interval: minutes(10), label: 'today', labelAt: [3, 12, 21, 30] },
  '1W': { count: 34, slots: 35, deviation: 0.0055, interval: minutes(60), label: 'past week', labelAt: [3, 10, 17, 24, 31] },
  '1M': { count: 22, slots: 22, deviation: 0.013, interval: DAY, label: 'past month', labelAt: [2, 7, 12, 17] },
  '3M': { count: 64, slots: 64, deviation: 0.013, interval: DAY, label: 'past 3 months', labelAt: [6, 19, 32, 45, 58] },
  '1Y': { count: 52, slots: 52, deviation: 0.03, interval: 7 * DAY, label: 'past year', labelAt: [4, 14, 24, 34, 44] },
};

const CANDLES_PER_DAY_1W = 7;

/**
 * Finished candles and the one still moving. `done` keeps its identity between ticks,
 * so anything drawn from it can be reused until a new candle starts.
 */
export type Series = { done: readonly Candle[]; last: Candle };
export type StockSeries = Readonly<Record<Timeframe, Series>>;

function startOf(tf: Timeframe, i: number, day: number): number {
  switch (tf) {
    case '1D':
      return day + SESSION_OPEN + i * FRAMES[tf].interval;
    case '1W': {
      const daysBack = 4 - Math.floor(i / CANDLES_PER_DAY_1W);
      return tradingDaysBefore(day, daysBack) + SESSION_OPEN + (i % CANDLES_PER_DAY_1W) * FRAMES[tf].interval;
    }
    case '1Y':
      return day - (FRAMES[tf].count - 1 - i) * 7 * DAY;
    default:
      return tradingDaysBefore(day, FRAMES[tf].count - 1 - i);
  }
}

/** The seeded walk for one range, in whole cents. It looks the same on every launch and ends on the seed price. */
function walk(stock: MockStock, tf: Timeframe, day: number): Candle[] {
  const { count } = FRAMES[tf];
  const random = seeded(hash(stock.symbol + tf));
  const deviation = FRAMES[tf].deviation * stock.volatility;
  const from =
    tf === '1D'
      ? stock.prevCloseCents * (1 + deviation * 0.6)
      : stock.seedCents / (1 + stock.returns[tf]);
  const path = bridge(count, from, stock.seedCents, deviation, random);

  return Array.from({ length: count }, (_, i) => {
    const start = path[i]!;
    const o = i > 0 && tf !== '1D' ? start * (1 + normal(random) * deviation * 0.2) : start;
    const c = path[i + 1]!;
    const h = Math.max(o, c) * (1 + Math.abs(normal(random)) * deviation * 0.5);
    const l = Math.min(o, c) * (1 - Math.abs(normal(random)) * deviation * 0.5);
    const v = 0.35 + random() * 0.5 + (Math.abs(c - o) / (start * deviation)) * 0.35;
    return {
      t: startOf(tf, i, day),
      o: Math.round(o),
      h: Math.round(h),
      l: Math.round(l),
      c: Math.round(c),
      v,
    };
  });
}

const split = (candles: Candle[]): Series => ({ done: candles.slice(0, -1), last: candles.at(-1)! });

export function makeStockSeries(stock: MockStock, day: number): StockSeries {
  const today = walk(stock, '1D', day);
  const open = today[0]!.o;
  const high = Math.max(...today.map((k) => k.h));
  const low = Math.min(...today.map((k) => k.l));
  const within = (price: number) => Math.min(high, Math.max(low, price));

  // The last daily candle is today's session, and the one before it ends on the previous close.
  const daily = (tf: '1M' | '3M') => {
    const candles = walk(stock, tf, day);
    const last = candles.at(-1)!;
    const before = candles.at(-2)!;
    const close = stock.prevCloseCents;
    candles.splice(-2, 2,
      { ...before, c: close, h: Math.max(before.h, close), l: Math.min(before.l, close) },
      { ...last, o: open, h: high, l: low },
    );
    return candles;
  };

  // Today's hourly candles cannot leave today's range, and this week's candle has to contain it.
  const hourly = walk(stock, '1W', day).map((k) =>
    k.t >= day ? { ...k, o: within(k.o), h: within(k.h), l: within(k.l), c: within(k.c) } : k,
  );
  const weekly = walk(stock, '1Y', day);
  const week = weekly.at(-1)!;
  weekly.splice(-1, 1, { ...week, h: Math.max(week.h, high), l: Math.min(week.l, low) });

  return {
    '1D': split(today),
    '1W': split(hourly),
    '1M': split(daily('1M')),
    '3M': split(daily('3M')),
    '1Y': split(weekly),
  };
}

/** Share of a usual candle's volume that one move adds. */
const VOLUME_PER_INTERVAL = 0.6;

/**
 * Moves a series to a new price and time. Starts a new candle once the interval has ended,
 * opening where the last one closed, and drops the oldest when the range is full.
 */
export function advance(series: Series, tf: Timeframe, price: number, now: number, elapsed: number): Series {
  const { interval, slots } = FRAMES[tf];
  const { last } = series;

  if (now >= last.t + interval) {
    const t = last.t + Math.floor((now - last.t) / interval) * interval;
    const next: Candle = { t, o: last.c, h: Math.max(last.c, price), l: Math.min(last.c, price), c: price, v: 0.02 };
    return { done: [...series.done, last].slice(-(slots - 1)), last: next };
  }
  if (price === last.c) return series;
  const v = last.v + (VOLUME_PER_INTERVAL * elapsed) / interval;
  return { done: series.done, last: { ...last, c: price, h: Math.max(last.h, price), l: Math.min(last.l, price), v } };
}

export function candlesOf(series: Series): Candle[] {
  return [...series.done, series.last];
}

export function candleLabel(tf: Timeframe, t: number): string {
  return tf === '1D' ? timeLabel(t) : dayLabel(t);
}
