import type { Candle } from '@/domain/types';
import { tradingDay } from '@/market/clock';
import { candlesOf, FRAMES, makeStockSeries } from '@/market/series';
import { STOCKS, TIMEFRAMES } from '@/market/stocks';

import { candlePaths, closingLine, horizontals, lineInBox } from '../paths';
import { extentOf, gridPrices, indexAt, makeScale, priceAt, type Scale, xOf, yOf } from '../scales';
import { layoutTags, type Mark, marksFor, placeMarks } from '../tags';

const candle = (o: number, h: number, l: number, c: number, v = 1): Candle => ({ t: 0, o, h, l, c, v });

const scaleFor = (candles: Candle[], patch: Partial<Parameters<typeof makeScale>[0]> = {}): Scale =>
  makeScale({ ...extentOf(candles), width: 390, slots: 39, tagsAbove: false, tagsBelow: false, fontScale: 1, ...patch });

/** Reads "M1 2V3" back into numbers. */
const wicks = (path: string) =>
  [...path.matchAll(/M([\d.]+) ([\d.]+)V([\d.]+)/g)].map(([, x, from, to]) => ({ x: +x!, from: +from!, to: +to! }));
const boxes = (path: string) =>
  [...path.matchAll(/M([\d.]+) ([\d.]+)H([\d.]+)V([\d.]+)H([\d.]+)Z/g)].map(([, left, top, right, bottom]) => ({
    left: +left!, top: +top!, right: +right!, bottom: +bottom!,
  }));

describe('scale', () => {
  const scale = scaleFor([candle(100, 200, 50, 150)]);

  it('matches the prototype at 390 wide', () => {
    expect(scale.plotRight).toBe(330);
    expect(scale.slot).toBeCloseTo(318 / 39);
    expect(scale.top).toBe(10);
    expect(scale.plotHeight).toBe(200);
    expect(scaleFor([candle(100, 200, 50, 150)], { tagsAbove: true, tagsBelow: true })).toMatchObject({ top: 30, plotHeight: 156 });
  });

  it('turns prices into positions and back', () => {
    for (const price of [50, 99, 200]) expect(priceAt(scale, yOf(scale, price))).toBeCloseTo(price);
    expect(yOf(scale, 200)).toBeGreaterThan(scale.top);
    expect(yOf(scale, 50)).toBeLessThan(scale.top + scale.plotHeight);
  });

  it('snaps to the candle under the finger and stays on the chart', () => {
    for (let i = 0; i < 33; i++) expect(indexAt(scale, xOf(scale, i), 33)).toBe(i);
    expect(indexAt(scale, -50, 33)).toBe(0);
    expect(indexAt(scale, 389, 33)).toBe(32);
  });

  it('picks a few round grid prices', () => {
    for (const stock of STOCKS) {
      const series = makeStockSeries(stock, tradingDay(new Date(2026, 11, 16)));
      for (const tf of TIMEFRAMES) {
        const prices = gridPrices(scaleFor(candlesOf(series[tf]), { slots: FRAMES[tf].slots }));
        expect(prices.length).toBeGreaterThanOrEqual(2);
        expect(prices.length).toBeLessThanOrEqual(5);
      }
    }
  });
});

describe('candle paths', () => {
  it('stops wicks at the edge of the body', () => {
    for (const stock of STOCKS) {
      const candles = candlesOf(makeStockSeries(stock, tradingDay(new Date(2026, 11, 16)))['1D']);
      const paths = candlePaths(candles, scaleFor(candles));
      for (const kind of ['Up', 'Down'] as const) {
        const bodies = boxes(paths[`body${kind}`]);
        for (const wick of wicks(paths[`wick${kind}`])) {
          const body = bodies.find((b) => b.left < wick.x && b.right > wick.x)!;
          expect(wick.to === body.top || wick.from === body.bottom).toBe(true);
        }
      }
    }
  });

  it('puts each candle in the path for its direction', () => {
    const candles = [candle(100, 120, 90, 110), candle(110, 120, 90, 100), candle(100, 100, 100, 100)];
    const paths = candlePaths(candles, scaleFor(candles));
    expect(boxes(paths.bodyUp)).toHaveLength(2);
    expect(boxes(paths.bodyDown)).toHaveLength(1);
    expect(boxes(paths.volumeUp)).toHaveLength(2);
    expect(wicks(paths.wickDown)).toHaveLength(2);
  });

  it('draws a candle that did not move as a thin bar without wicks', () => {
    const paths = candlePaths([candle(100, 100, 100, 100)], scaleFor([candle(90, 120, 80, 110)]));
    const [body] = boxes(paths.bodyUp);
    expect(body!.bottom - body!.top).toBeCloseTo(1);
    expect(paths.wickUp).toBe('');
  });

  it('gives the same picture when the last candle is built on its own', () => {
    const candles = candlesOf(makeStockSeries(STOCKS[0]!, tradingDay(new Date(2026, 11, 16)))['1D']);
    const scale = scaleFor(candles);
    const whole = candlePaths(candles, scale);
    const done = candlePaths(candles.slice(0, -1), scale);
    const last = candlePaths(candles.slice(-1), scale, candles.length - 1);
    for (const key of Object.keys(whole) as (keyof typeof whole)[]) expect(done[key] + last[key]).toBe(whole[key]);
  });
});

describe('lines', () => {
  it('draws the close of each candle and closes the area below it', () => {
    const candles = [candle(100, 120, 90, 110), candle(110, 120, 90, 100)];
    const { line, area } = closingLine(candles, scaleFor(candles));
    expect(line).toMatch(/^M[\d.]+ [\d.]+L[\d.]+ [\d.]+$/);
    expect(area.startsWith(line)).toBe(true);
    expect(area.endsWith('Z')).toBe(true);
  });

  it('fits values into a box, even when they are all the same', () => {
    expect(lineInBox([1, 3], { width: 10, top: 2, height: 8, slots: 1 })).toEqual({ line: 'M0 10L10 2', startY: 10 });
    expect(lineInBox([5, 5], { width: 10, top: 2, height: 8, slots: 1 }).line).toBe('M0 2L10 2');
    expect(horizontals([1, 2.5], 330)).toBe('M0 1H330M0 2.5H330');
  });
});

describe('tags', () => {
  const scale = scaleFor([candle(100, 200, 50, 150)]);
  const mark = (price: number, label = 'Buy 10 at 176.50'): Mark => ({ kind: 'order', price, label });
  const placed = (marks: Mark[]) => placeMarks(marks, { low: 50, high: 200 });
  const width = (label: string) => label.length * 7 + 12;

  it('names the average cost first, then open orders for this stock', () => {
    const order = { id: '1', symbol: 'NVLT', side: 'buy', type: 'limit', shares: 10, limitCents: 17_650, status: 'open', createdAt: 0 } as const;
    const marks = marksFor('NVLT', { symbol: 'NVLT', shares: 40, costCents: 626_200 }, [order, { ...order, symbol: 'KYTE' }, { ...order, status: 'cancelled' }]);
    expect(marks.map((m) => m.label)).toEqual(['Your avg 156.55', 'Buy 10 at 176.50']);
  });

  it('puts off-scale marks in one row that never overlaps or leaves the chart', () => {
    for (const [right, fontScale] of [[390, 1], [360, 1], [390, 1.3], [360, 1.3]] as const) {
      const tags = layoutTags(placed([mark(10), mark(11), mark(12), mark(13)]), scale, right, fontScale);
      expect(new Set(tags.map((t) => t.y)).size).toBe(1);
      expect(tags.at(-1)!.label).toMatch(/^\+\d ↓$/);
      tags.forEach((tag, i) => {
        const end = tag.x + width(tag.label) * fontScale;
        expect(end).toBeLessThanOrEqual(tags[i + 1]?.x ?? right);
      });
    }
  });

  it('keeps the off-scale row clear of the candles', () => {
    const below = makeScale({ low: 50, high: 200, maxVolume: 1, width: 390, slots: 39, tagsAbove: true, tagsBelow: true, fontScale: 1.3 });
    const tags = layoutTags(placed([mark(10), mark(900)]), below, 390, 1.3);
    const [up, down] = [tags.find((t) => t.label.endsWith('↑'))!, tags.find((t) => t.label.endsWith('↓'))!];
    expect(up.y + 18 * 1.3).toBeLessThan(yOf(below, 200));
    expect(down.y).toBeGreaterThan(yOf(below, 50));
    expect(down.y + 18 * 1.3).toBeLessThanOrEqual(218);
  });

  it('moves on-scale tags apart and keeps them on the plot', () => {
    for (const price of [52, 120, 199]) {
      const tags = layoutTags(placed([mark(price), mark(price + 0.1), mark(price - 0.1)]), scale, 390, 1);
      tags.forEach((tag, i) => {
        if (i > 0) expect(tag.y - tags[i - 1]!.y).toBeGreaterThanOrEqual(20.99);
      });
      expect(tags.at(-1)!.y + 9).toBeLessThanOrEqual(scale.top + scale.plotHeight + 0.01);
    }
  });
});
