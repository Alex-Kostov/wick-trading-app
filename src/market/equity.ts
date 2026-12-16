import { DEPOSIT_CENTS } from '@/domain/account';

import { DAY } from './clock';
import { bridge, hash, seeded } from './random';

export const RANGES = ['1D', '1W', '1M', 'All'] as const;
export type Range = (typeof RANGES)[number];

export const RANGE_LABELS: Record<Range, string> = {
  '1D': 'today',
  '1W': 'past week',
  '1M': 'past month',
  All: 'since you started',
};

/** What the practice account gained before each range began. */
const EARLIER_GAIN = { '1W': 129_000, '1M': 47_000 } as const;
const RANGE_DAYS = { '1W': 7, '1M': 30 } as const;
const STEPS = 60;

/** Portfolio value when the range began. An account younger than the range began with its deposit. */
export function startValue(
  range: Range,
  valueCents: number,
  dayGainCents: number,
  firstFillAt: number | undefined,
  now: number,
): number {
  if (range === '1D') return valueCents - dayGainCents;
  if (range === 'All') return DEPOSIT_CENTS;
  const began = now - RANGE_DAYS[range] * DAY;
  return firstFillAt !== undefined && firstFillAt < began ? DEPOSIT_CENTS + EARLIER_GAIN[range] : DEPOSIT_CENTS;
}

/** Mock history: the same walk every time, pinned to the start of the range and the live value. */
export function equityHistory(range: Range, startCents: number, valueCents: number): number[] {
  const deviation = range === '1D' ? 0.0006 : 0.0022;
  return bridge(STEPS, startCents, valueCents, deviation, seeded(hash('eq' + range)));
}
