import { LAUNCH_TIME } from './clock';
import { normal, type Random } from './random';
import { advance, makeStockSeries, type StockSeries } from './series';
import { type MockStock, STOCKS, TIMEFRAMES } from './stocks';

export const TICK_MS = 900;

const OTHERS_MOVE = 0.45;
const STEP_DEVIATION = 0.0007;
const PULL_TO_SEED = 0.03;

/** `direction` is how the price moved on the latest tick, or 0 if it did not. */
export type Quote = { priceCents: number; direction: -1 | 0 | 1 };

export type Market = {
  /** Market time of the latest tick. */
  now: number;
  quotes: Readonly<Record<string, Quote>>;
  series: Readonly<Record<string, StockSeries>>;
};

export function openMarket(day: number): Market {
  return {
    now: day + LAUNCH_TIME,
    quotes: Object.fromEntries(STOCKS.map((s) => [s.symbol, { priceCents: s.seedCents, direction: 0 }])),
    series: Object.fromEntries(STOCKS.map((s) => [s.symbol, makeStockSeries(s, day)])),
  };
}

/** One random step, with a gentle pull back to the seed price so a long session never drifts away. */
export function nextPrice(stock: MockStock, priceCents: number, random: Random): number {
  const pull = ((stock.seedCents - priceCents) / stock.seedCents) * PULL_TO_SEED;
  return Math.round(priceCents * (1 + normal(random) * STEP_DEVIATION * stock.volatility + pull));
}

/** Stocks that did not change keep the same quote and series objects, so their rows do not redraw. */
export function tick(market: Market, openSymbol: string, random: Random = Math.random): Market {
  const now = market.now + TICK_MS;
  const quotes: Record<string, Quote> = {};
  const series: Record<string, StockSeries> = {};

  for (const stock of STOCKS) {
    const { symbol } = stock;
    const quote = market.quotes[symbol]!;
    const moves = symbol === openSymbol || random() <= OTHERS_MOVE;
    const price = moves ? nextPrice(stock, quote.priceCents, random) : quote.priceCents;
    const direction = Math.sign(price - quote.priceCents) as Quote['direction'];
    quotes[symbol] =
      price === quote.priceCents && direction === quote.direction ? quote : { priceCents: price, direction };

    const before = market.series[symbol]!;
    const after = { ...before };
    for (const tf of TIMEFRAMES) after[tf] = advance(before[tf], tf, price, now, TICK_MS);
    series[symbol] = TIMEFRAMES.every((tf) => after[tf] === before[tf]) ? before : after;
  }
  return { now, quotes, series };
}

export function pricesOf(quotes: Market['quotes']): Record<string, number> {
  return Object.fromEntries(Object.entries(quotes).map(([symbol, quote]) => [symbol, quote.priceCents]));
}
