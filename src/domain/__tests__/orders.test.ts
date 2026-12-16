import { deriveAccount } from '../account';
import {
  cancelOrder,
  canRestore,
  closedOrders,
  createOrder,
  fillReached,
  limitIsMet,
  openOrders,
  restoreOrder,
} from '../orders';
import { seedOrders } from '@/market/seedOrders';

const orders = seedOrders(new Date(2026, 11, 16));
const HGRD_SELL = '9';
const NVLT_BUY = '10';
const CANCELLED_AT = new Date(2026, 11, 16, 15).getTime();

describe('limits', () => {
  it('buys at or below the limit and sells at or above it', () => {
    expect(limitIsMet('buy', 100, 100)).toBe(true);
    expect(limitIsMet('buy', 100, 99)).toBe(true);
    expect(limitIsMet('buy', 100, 101)).toBe(false);
    expect(limitIsMet('sell', 100, 100)).toBe(true);
    expect(limitIsMet('sell', 100, 101)).toBe(true);
    expect(limitIsMet('sell', 100, 99)).toBe(false);
  });
});

describe('createOrder', () => {
  it('fills a market order at the current price', () => {
    const order = createOrder('1', { symbol: 'NVLT', side: 'buy', type: 'market', shares: 2 }, 18_433, 5);
    expect(order).toMatchObject({ status: 'filled', fillCents: 18_433, filledAt: 5, createdAt: 5 });
    expect(order.limitCents).toBeUndefined();
  });

  it('leaves a limit open until the price reaches it', () => {
    const order = createOrder('1', { symbol: 'NVLT', side: 'buy', type: 'limit', shares: 2, limitCents: 18_000 }, 18_433, 5);
    expect(order).toMatchObject({ status: 'open', limitCents: 18_000 });
    expect(order.fillCents).toBeUndefined();
  });

  it('fills a limit that already meets the market at the better market price', () => {
    const order = createOrder('1', { symbol: 'NVLT', side: 'buy', type: 'limit', shares: 2, limitCents: 19_000 }, 18_433, 5);
    expect(order).toMatchObject({ status: 'filled', limitCents: 19_000, fillCents: 18_433 });
  });
});

describe('fillReached', () => {
  it('returns the same orders when nothing is reached', () => {
    const result = fillReached(orders, { NVLT: 18_420, HGRD: 6_248 }, 99);
    expect(result.orders).toBe(orders);
    expect(result.filled).toEqual([]);
  });

  it('fills at the tick price and frees the reservation', () => {
    const before = deriveAccount(orders);
    const result = fillReached(orders, { NVLT: 17_640, HGRD: 6_811 }, 99);
    expect(result.filled.map((o) => [o.id, o.fillCents, o.filledAt])).toEqual([
      [HGRD_SELL, 6_811, 99],
      [NVLT_BUY, 17_640, 99],
    ]);
    const after = deriveAccount(result.orders);
    expect(after.cashCents).toBe(before.cashCents + 20 * 6_811 - 10 * 17_640);
    expect(after.buyingPowerCents).toBe(after.cashCents);
    expect(after.lockedShares).toEqual({});
  });

  it('ignores stocks without a price', () => {
    expect(fillReached(orders, {}, 99).filled).toEqual([]);
  });
});

describe('cancel and undo', () => {
  it('cancel frees the reserved cash and undo reserves it again', () => {
    const cancelled = cancelOrder(orders, NVLT_BUY, CANCELLED_AT);
    expect(deriveAccount(cancelled).buyingPowerCents).toBe(deriveAccount(orders).cashCents);
    expect(closedOrders(cancelled)[0]).toMatchObject({ id: NVLT_BUY, status: 'cancelled' });
    expect(restoreOrder(cancelled, NVLT_BUY)).toEqual(orders);
  });

  it('only touches open orders', () => {
    expect(cancelOrder(orders, '1', CANCELLED_AT)).toEqual(orders);
    expect(restoreOrder(orders, '1')).toEqual(orders);
  });

  it('cannot undo once the cash or shares are used elsewhere', () => {
    const buy = orders.find((o) => o.id === NVLT_BUY)!;
    const sell = orders.find((o) => o.id === HGRD_SELL)!;
    const account = deriveAccount(orders);
    expect(canRestore(buy, account)).toBe(true);
    expect(canRestore(buy, { ...account, buyingPowerCents: 176_499 })).toBe(false);
    expect(canRestore(sell, account)).toBe(true);
    expect(canRestore(sell, { ...account, lockedShares: { HGRD: 41 } })).toBe(false);
  });
});

describe('lists', () => {
  it('shows open and closed orders latest first', () => {
    expect(openOrders(orders).map((o) => o.id)).toEqual(['10', '9']);
    expect(closedOrders(orders).map((o) => o.id)).toEqual(['8', '7', '6', '5', '4', '3', '2', '1']);
  });
});
