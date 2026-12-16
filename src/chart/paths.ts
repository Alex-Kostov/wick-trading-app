import type { Candle } from '@/domain/types';

import { type Scale, volumeBar, xOf, yOf } from './scales';

// Every function here returns SVG path text, which Skia parses natively. That keeps the geometry pure and testable.

/** One path per kind of mark, so the whole chart is a handful of draw calls. */
export type CandlePaths = {
  wickUp: string;
  wickDown: string;
  bodyUp: string;
  bodyDown: string;
  volumeUp: string;
  volumeDown: string;
};

/** A body is at least this tall, so an unchanged candle still shows. */
const MIN_BODY = 1;
const AREA_BOTTOM = 212;

const n = (value: number) => String(Math.round(value * 100) / 100);

const bar = (left: number, top: number, width: number, bottom: number) =>
  `M${n(left)} ${n(top)}H${n(left + width)}V${n(bottom)}H${n(left)}Z`;

/** `from` is the position of the first candle, so the last one can be built on its own. */
export function candlePaths(candles: readonly Candle[], scale: Scale, from = 0): CandlePaths {
  const paths: CandlePaths = { wickUp: '', wickDown: '', bodyUp: '', bodyDown: '', volumeUp: '', volumeDown: '' };
  candles.forEach((k, i) => {
    const kind = k.c >= k.o ? 'Up' : 'Down';
    const x = xOf(scale, from + i);
    const left = x - scale.bodyWidth / 2;
    const top = yOf(scale, Math.max(k.o, k.c));
    const bottom = Math.max(top + MIN_BODY, yOf(scale, Math.min(k.o, k.c)));
    const high = yOf(scale, k.h);
    const low = yOf(scale, k.l);

    // Wicks stop at the edge of the body, because up candles are hollow.
    if (high < top) paths[`wick${kind}`] += `M${n(x)} ${n(high)}V${n(top)}`;
    if (low > bottom) paths[`wick${kind}`] += `M${n(x)} ${n(bottom)}V${n(low)}`;
    paths[`body${kind}`] += bar(left, top, scale.bodyWidth, bottom);

    const volume = volumeBar(scale, k.v);
    paths[`volume${kind}`] += bar(left, volume.y, scale.bodyWidth, volume.y + volume.height);
  });
  return paths;
}

export function closingLine(candles: readonly Candle[], scale: Scale): { line: string; area: string } {
  const line = candles.map((k, i) => `${i === 0 ? 'M' : 'L'}${n(xOf(scale, i))} ${n(yOf(scale, k.c))}`).join('');
  return { line, area: `${line}V${AREA_BOTTOM}H${n(xOf(scale, 0))}Z` };
}

export function horizontals(ys: readonly number[], right: number): string {
  return ys.map((y) => `M0 ${n(y)}H${n(right)}`).join('');
}

/** A plain line through values, stretched to fill a box. Used by the sparkline and the portfolio chart. */
export function lineInBox(
  values: readonly number[],
  box: { width: number; top: number; height: number; slots: number },
): { line: string; startY: number } {
  const low = Math.min(...values);
  const high = Math.max(...values);
  const y = (value: number) => box.top + ((high - value) / (high - low || 1)) * box.height;
  const line = values
    .map((value, i) => `${i === 0 ? 'M' : 'L'}${n((i / box.slots) * box.width)} ${n(y(value))}`)
    .join('');
  return { line, startY: y(values[0] ?? 0) };
}
