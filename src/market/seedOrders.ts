import type { Order } from '@/domain/types';

import { tradingDay, tradingDaysBefore } from './clock';

type Seed = Omit<Order, 'id' | 'createdAt' | 'filledAt' | 'cancelledAt'> & { daysAgo: number };

/** The practice account's history. Ages are in trading days, so the demo stays current. */
const SEEDS: readonly Seed[] = [
  { daysAgo: 45, symbol: 'NVLT', side: 'buy', type: 'market', shares: 30, fillCents: 15120, status: 'filled' },
  { daysAgo: 39, symbol: 'KYTE', side: 'buy', type: 'market', shares: 12, fillCents: 21840, status: 'filled' },
  { daysAgo: 31, symbol: 'HGRD', side: 'buy', type: 'limit', shares: 60, limitCents: 6625, fillCents: 6625, status: 'filled' },
  { daysAgo: 24, symbol: 'PXLH', side: 'buy', type: 'market', shares: 40, fillCents: 7890, status: 'filled' },
  { daysAgo: 19, symbol: 'PXLH', side: 'sell', type: 'market', shares: 15, fillCents: 8830, status: 'filled' },
  { daysAgo: 15, symbol: 'RIVT', side: 'buy', type: 'limit', shares: 5, limitCents: 13900, status: 'cancelled' },
  { daysAgo: 11, symbol: 'NVLT', side: 'buy', type: 'market', shares: 10, fillCents: 17260, status: 'filled' },
  { daysAgo: 5, symbol: 'KYTE', side: 'sell', type: 'market', shares: 4, fillCents: 23310, status: 'filled' },
  { daysAgo: 3, symbol: 'HGRD', side: 'sell', type: 'limit', shares: 20, limitCents: 6800, status: 'open' },
  { daysAgo: 1, symbol: 'NVLT', side: 'buy', type: 'limit', shares: 10, limitCents: 17650, status: 'open' },
];

export function seedOrders(now: Date): Order[] {
  const today = tradingDay(now);
  return SEEDS.map(({ daysAgo, ...seed }, i) => {
    const day = new Date(tradingDaysBefore(today, daysAgo));
    const at = new Date(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), 12).getTime();
    return {
      ...seed,
      id: String(i + 1),
      createdAt: at,
      ...(seed.status === 'filled' && { filledAt: at }),
      ...(seed.status === 'cancelled' && { cancelledAt: at }),
    };
  });
}
