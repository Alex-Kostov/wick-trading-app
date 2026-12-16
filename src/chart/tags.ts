import { averageCost, type Position } from '@/domain/account';
import { plain } from '@/domain/money';
import type { Order } from '@/domain/types';

import { type Extent, paddedRange, type Scale, yOf } from './scales';

/** A price worth marking on the chart: what you paid, or where an order waits. */
export type Mark = { kind: 'average' | 'order'; price: number; label: string };

export type Tag = { key: string; x: number; y: number; label: string };

export type PlacedMarks = { above: Mark[]; inside: Mark[]; below: Mark[] };

const LEFT = 8;
const CHAR_WIDTH = 7;
/** Padding inside a tag plus the space after it. */
const TAG_EXTRA = 18;
const TAG_HALF = 9;
const TAG_STEP = 21;
const ROW_ABOVE = 5;
const ROW_BELOW = 193;

export function marksFor(symbol: string, position: Position | undefined, orders: readonly Order[]): Mark[] {
  const marks: Mark[] = [];
  if (position) {
    const price = averageCost(position);
    marks.push({ kind: 'average', price, label: `Your avg ${plain(price)}` });
  }
  for (const order of orders) {
    if (order.status !== 'open' || order.symbol !== symbol || order.limitCents === undefined) continue;
    const side = order.side === 'buy' ? 'Buy' : 'Sell';
    marks.push({ kind: 'order', price: order.limitCents, label: `${side} ${order.shares} at ${plain(order.limitCents)}` });
  }
  return marks;
}

export function placeMarks(marks: readonly Mark[], extent: Pick<Extent, 'low' | 'high'>): PlacedMarks {
  const { low, high } = paddedRange(extent);
  return {
    above: marks.filter((m) => m.price >= high),
    inside: marks.filter((m) => m.price > low && m.price < high),
    below: marks.filter((m) => m.price <= low),
  };
}

/** Puts off-scale marks side by side in one row. Whatever does not fit is counted at the end. */
function edgeRow(marks: readonly Mark[], y: number, arrow: string, right: number, fontScale: number): Tag[] {
  const widthOf = (label: string) => Math.ceil(label.length * CHAR_WIDTH * fontScale) + TAG_EXTRA;
  const tags: Tag[] = [];
  let x = LEFT;
  for (const [i, mark] of marks.entries()) {
    const label = `${mark.label} ${arrow}`;
    const left = marks.length - i;
    const more = `+${left} ${arrow}`;
    const reserve = left > 1 ? widthOf(`+${left - 1} ${arrow}`) : 0;
    if (i > 0 && x + widthOf(label) + reserve > right) {
      tags.push({ key: `${arrow}more`, x, y, label: more });
      break;
    }
    tags.push({ key: `${arrow}${i}`, x, y, label });
    x += widthOf(label);
  }
  return tags;
}

/** Tags on the price scale sit on their line, and move apart when they would overlap. */
function insideTags(marks: readonly Mark[], scale: Scale, fontScale: number): Tag[] {
  const half = TAG_HALF * fontScale;
  const step = TAG_STEP * fontScale;
  const tags = marks
    .map((mark, i) => ({ key: `in${i}`, x: LEFT, y: yOf(scale, mark.price) - half, label: mark.label }))
    .sort((a, b) => a.y - b.y);
  for (let i = 1; i < tags.length; i++) tags[i]!.y = Math.max(tags[i]!.y, tags[i - 1]!.y + step);
  // Pushing down can run past the plot, so push back up from the bottom.
  let limit = scale.top + scale.plotHeight - half;
  for (let i = tags.length - 1; i >= 0; i--) {
    tags[i]!.y = Math.min(tags[i]!.y, limit);
    limit = tags[i]!.y - step;
  }
  return tags;
}

export function layoutTags(placed: PlacedMarks, scale: Scale, right: number, fontScale: number): Tag[] {
  return [
    ...insideTags(placed.inside, scale, fontScale),
    ...edgeRow(placed.above, ROW_ABOVE, '↑', right, fontScale),
    ...edgeRow(placed.below, ROW_BELOW, '↓', right, fontScale),
  ];
}
