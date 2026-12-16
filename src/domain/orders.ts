import { type Account, sellableShares } from './account';
import type { Order, OrderType, Prices, Side } from './types';

/** True when a limit can trade at this price: a buy at or below it, a sell at or above it. */
export function limitIsMet(side: Side, limitCents: number, priceCents: number): boolean {
  return side === 'buy' ? priceCents <= limitCents : priceCents >= limitCents;
}

export type NewOrder = {
  symbol: string;
  side: Side;
  type: OrderType;
  shares: number;
  limitCents?: number;
};

/** Market orders, and limits that already meet the market, fill at once at the current price. */
export function createOrder(id: string, input: NewOrder, priceCents: number, now: number): Order {
  const { limitCents, ...rest } = input;
  const base = { id, ...rest, createdAt: now };
  if (input.type === 'limit' && limitCents !== undefined) {
    return limitIsMet(input.side, limitCents, priceCents)
      ? { ...base, limitCents, status: 'filled', fillCents: priceCents, filledAt: now }
      : { ...base, limitCents, status: 'open' };
  }
  return { ...base, status: 'filled', fillCents: priceCents, filledAt: now };
}

/** Fills every open limit that the current prices reach, at the tick price. Returns the same array when nothing fills. */
export function fillReached(
  orders: readonly Order[],
  prices: Prices,
  now: number,
): { orders: readonly Order[]; filled: Order[] } {
  const filled: Order[] = [];
  const next = orders.map((order) => {
    const price = prices[order.symbol];
    if (order.status !== 'open' || order.limitCents === undefined || price === undefined) return order;
    if (!limitIsMet(order.side, order.limitCents, price)) return order;
    const done: Order = { ...order, status: 'filled', fillCents: price, filledAt: now };
    filled.push(done);
    return done;
  });
  return filled.length > 0 ? { orders: next, filled } : { orders, filled };
}

export function cancelOrder(orders: readonly Order[], id: string, now: number): readonly Order[] {
  return orders.map((order) =>
    order.id === id && order.status === 'open' ? { ...order, status: 'cancelled', cancelledAt: now } : order,
  );
}

/** Undo of a cancel. Another order may have used the cash or shares since, so check canRestore first. */
export function restoreOrder(orders: readonly Order[], id: string): readonly Order[] {
  return orders.map((order) => {
    if (order.id !== id || order.status !== 'cancelled') return order;
    const { cancelledAt: _, ...rest } = order;
    return { ...rest, status: 'open' };
  });
}

export function canRestore(order: Order, account: Account): boolean {
  return order.side === 'buy'
    ? order.shares * (order.limitCents ?? 0) <= account.buyingPowerCents
    : order.shares <= sellableShares(account, order.symbol);
}

export function openOrders(orders: readonly Order[]): Order[] {
  return orders.filter((o) => o.status === 'open').reverse();
}

const closedAt = (o: Order) => o.filledAt ?? o.cancelledAt ?? o.createdAt;

/** Filled and cancelled orders, latest first. */
export function closedOrders(orders: readonly Order[]): Order[] {
  return orders
    .filter((o) => o.status !== 'open')
    .reverse()
    .sort((a, b) => closedAt(b) - closedAt(a));
}
