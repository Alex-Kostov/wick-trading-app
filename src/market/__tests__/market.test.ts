import { DAY, dayLabel, localDayLabel, startOfLocalDay, timeLabel, tradingDay, tradingDaysBefore } from '../clock';
import { openMarket, pricesOf, tick, TICK_MS } from '../engine';
import { seeded } from '../random';
import { seedOrders } from '../seedOrders';
import { advance, candleLabel, candlesOf, FRAMES, makeStockSeries, type Series } from '../series';
import { findStock, SEED_PRICES, STOCKS, TIMEFRAMES } from '../stocks';

const WEDNESDAY = tradingDay(new Date(2026, 11, 16, 9));

describe('clock', () => {
  it('uses the last weekday during a weekend', () => {
    expect(dayLabel(tradingDay(new Date(2026, 11, 19)))).toBe('Dec 18');
    expect(dayLabel(tradingDay(new Date(2026, 11, 20)))).toBe('Dec 18');
    expect(dayLabel(tradingDay(new Date(2026, 11, 21)))).toBe('Dec 21');
  });

  it('skips weekends when counting back', () => {
    expect(dayLabel(tradingDaysBefore(WEDNESDAY, 3))).toBe('Dec 11');
    expect(tradingDaysBefore(WEDNESDAY, 0)).toBe(WEDNESDAY);
  });

  it('finds the start of the local day', () => {
    const noon = new Date(2026, 11, 16, 12).getTime();
    expect(startOfLocalDay(noon)).toBe(new Date(2026, 11, 16).getTime());
  });
});

describe('seed orders', () => {
  it('carry the dates in the prototype on the day it was made', () => {
    const dates = seedOrders(new Date(2026, 11, 16)).map((o) => localDayLabel(o.createdAt));
    expect(dates).toEqual(['Oct 14', 'Oct 22', 'Nov 3', 'Nov 12', 'Nov 19', 'Nov 25', 'Dec 1', 'Dec 9', 'Dec 11', 'Dec 15']);
  });
});

describe.each(STOCKS.map((s) => s.symbol))('history of %s', (symbol) => {
  const stock = findStock(symbol)!;
  const series = makeStockSeries(stock, WEDNESDAY);

  it('looks the same on each launch and ends on the live price', () => {
    expect(makeStockSeries(stock, WEDNESDAY)).toEqual(series);
    for (const tf of TIMEFRAMES) {
      expect(series[tf].last.c).toBe(stock.seedCents);
      expect(candlesOf(series[tf])).toHaveLength(FRAMES[tf].count);
    }
  });

  it('has sound candles in time order', () => {
    for (const tf of TIMEFRAMES) {
      const candles = candlesOf(series[tf]);
      candles.forEach((k, i) => {
        expect(k.h).toBeGreaterThanOrEqual(Math.max(k.o, k.c));
        expect(k.l).toBeLessThanOrEqual(Math.min(k.o, k.c));
        expect([k.o, k.h, k.l, k.c].every(Number.isInteger)).toBe(true);
        if (i > 0) expect(k.t).toBeGreaterThan(candles[i - 1]!.t);
      });
    }
  });

  it('agrees with itself across ranges', () => {
    const today = candlesOf(series['1D']);
    const high = Math.max(...today.map((k) => k.h));
    const low = Math.min(...today.map((k) => k.l));
    for (const tf of ['1M', '3M'] as const) {
      expect(series[tf].last).toMatchObject({ o: today[0]!.o, h: high, l: low, c: stock.seedCents });
      expect(series[tf].done.at(-1)!.c).toBe(stock.prevCloseCents);
    }
    for (const k of candlesOf(series['1W']).filter((c) => c.t >= WEDNESDAY)) {
      expect(k.h).toBeLessThanOrEqual(high);
      expect(k.l).toBeGreaterThanOrEqual(low);
    }
    expect(series['1Y'].last.h).toBeGreaterThanOrEqual(high);
    expect(series['1Y'].last.l).toBeLessThanOrEqual(low);
  });
});

describe('time labels', () => {
  const series = makeStockSeries(STOCKS[0]!, WEDNESDAY);
  it('match the prototype', () => {
    const labels = (tf: (typeof TIMEFRAMES)[number]) =>
      FRAMES[tf].labelAt.map((i) => candleLabel(tf, candlesOf(series[tf])[i]!.t));
    expect(labels('1D')).toEqual(['10:00', '11:30', '13:00', '14:30']);
    expect(labels('1W')).toEqual(['Dec 10', 'Dec 11', 'Dec 14', 'Dec 15', 'Dec 16']);
    expect(labels('1M').at(-1)).toBe('Dec 10');
    expect(timeLabel(series['1D'].last.t)).toBe('14:50');
  });
});

describe('advance', () => {
  const start: Series = {
    done: [{ t: 0, o: 100, h: 110, l: 90, c: 105, v: 1 }],
    last: { t: FRAMES['1D'].interval, o: 105, h: 106, l: 104, c: 105, v: 0.5 },
  };
  const { interval, slots } = FRAMES['1D'];

  it('moves only the last candle inside its interval', () => {
    const next = advance(start, '1D', 108, 2 * interval - 1, 900);
    expect(next.done).toBe(start.done);
    expect(next.last).toMatchObject({ t: interval, o: 105, h: 108, l: 104, c: 108 });
  });

  it('changes nothing when the price stands still', () => {
    expect(advance(start, '1D', 105, interval + 1, 900)).toBe(start);
  });

  it('starts a new candle when the interval ends, opening at the last close', () => {
    const next = advance(start, '1D', 103, 2 * interval, 900);
    expect(next.done).toEqual([...start.done, start.last]);
    expect(next.last).toMatchObject({ t: 2 * interval, o: 105, h: 105, l: 103, c: 103 });
  });

  it('drops the oldest candle once the range is full', () => {
    let series = start;
    for (let i = 2; i < slots + 10; i++) series = advance(series, '1D', 105, i * interval, 900);
    expect(candlesOf(series)).toHaveLength(slots);
  });
});

describe('tick', () => {
  it('moves the open stock on every tick and the others about 45% of the time', () => {
    const random = seeded(1);
    let market = openMarket(WEDNESDAY);
    const moved: Record<string, number> = {};
    for (let i = 0; i < 2_000; i++) {
      market = tick(market, 'NVLT', random);
      for (const [symbol, quote] of Object.entries(market.quotes)) {
        if (quote.direction !== 0) moved[symbol] = (moved[symbol] ?? 0) + 1;
      }
    }
    // Some steps round to the same cent, so the counts sit a little below the odds.
    expect(moved['NVLT']! / 2_000).toBeGreaterThan(0.9);
    expect(moved['KYTE']! / 2_000).toBeGreaterThan(0.38);
    expect(moved['KYTE']! / 2_000).toBeLessThan(0.48);
  });

  it('keeps untouched stocks identical so their rows do not redraw', () => {
    const market = openMarket(WEDNESDAY);
    const next = tick(market, 'NVLT', () => 0.9);
    expect(next.quotes['KYTE']).toBe(market.quotes['KYTE']);
    expect(next.series['KYTE']).toBe(market.series['KYTE']);
    expect(next.quotes['NVLT']).not.toBe(market.quotes['NVLT']);
    expect(next.now - market.now).toBe(TICK_MS);
  });

  it('stays near the seed price over a long session, with every range on the live price', () => {
    const random = seeded(2);
    let market = openMarket(WEDNESDAY);
    for (let i = 0; i < 5_000; i++) market = tick(market, 'VGNX', random);
    const prices = pricesOf(market.quotes);
    for (const [symbol, seed] of Object.entries(SEED_PRICES)) {
      expect(Math.abs(prices[symbol]! / seed - 1)).toBeLessThan(0.05);
      const series = market.series[symbol]!;
      for (const tf of TIMEFRAMES) expect(series[tf].last.c).toBe(prices[symbol]);
    }
  });

  it('starts a new ten-minute candle about 90 seconds after launch', () => {
    let market = openMarket(WEDNESDAY);
    for (let i = 0; i < 99; i++) market = tick(market, 'NVLT', seeded(3));
    expect(market.series['NVLT']!['1D'].done).toHaveLength(32);
    market = tick(market, 'NVLT', seeded(3));
    expect(market.series['NVLT']!['1D'].done).toHaveLength(33);
    expect(timeLabel(market.series['NVLT']!['1D'].last.t)).toBe('15:00');
    expect(market.series['NVLT']!['1M'].done).toHaveLength(21);
    expect(market.now).toBeLessThan(WEDNESDAY + DAY);
  });
});
