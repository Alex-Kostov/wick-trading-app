import type { Order, Prices } from './types';

export const DEPOSIT_CENTS = 2_500_000;

export type Position = { symbol: string; shares: number; costCents: number };

export type Account = {
  cashCents: number;
  realizedCents: number;
  /** Cash minus what open limit buys have reserved. */
  buyingPowerCents: number;
  positions: Readonly<Record<string, Position>>;
  /** Shares reserved by open limit sells. */
  lockedShares: Readonly<Record<string, number>>;
  /** Realized P&L of each filled sell, by order id. */
  gainByOrder: Readonly<Record<string, number>>;
};

/**
 * The part of a position's total cost that belongs to `shares` of it, in whole cents.
 * Selling everything always takes the whole remaining cost, so no cent is ever lost.
 */
export function costOf(position: Position | undefined, shares: number): number {
  if (!position || position.shares === 0) return 0;
  return Math.round((position.costCents * shares) / position.shares);
}

export function averageCost(position: Position | undefined): number {
  return position && position.shares > 0 ? position.costCents / position.shares : 0;
}

function byFillTime(a: Order, b: Order): number {
  return (a.filledAt ?? a.createdAt) - (b.filledAt ?? b.createdAt);
}

/** Orders are the only stored truth. Everything about the account is derived here. */
export function deriveAccount(orders: readonly Order[]): Account {
  const positions: Record<string, Position> = {};
  const lockedShares: Record<string, number> = {};
  const gainByOrder: Record<string, number> = {};
  let cashCents = DEPOSIT_CENTS;
  let realizedCents = 0;
  let reservedCents = 0;

  for (const order of orders.filter((o) => o.status === 'filled').sort(byFillTime)) {
    const amount = order.shares * (order.fillCents ?? 0);
    const held = positions[order.symbol] ?? { symbol: order.symbol, shares: 0, costCents: 0 };
    if (order.side === 'buy') {
      cashCents -= amount;
      positions[order.symbol] = {
        ...held,
        shares: held.shares + order.shares,
        costCents: held.costCents + amount,
      };
    } else {
      const cost = costOf(held, order.shares);
      cashCents += amount;
      realizedCents += amount - cost;
      gainByOrder[order.id] = amount - cost;
      positions[order.symbol] = {
        ...held,
        shares: held.shares - order.shares,
        costCents: held.costCents - cost,
      };
    }
  }

  for (const order of orders) {
    if (order.status !== 'open') continue;
    if (order.side === 'buy') reservedCents += order.shares * (order.limitCents ?? 0);
    else lockedShares[order.symbol] = (lockedShares[order.symbol] ?? 0) + order.shares;
  }

  for (const symbol of Object.keys(positions)) {
    if (positions[symbol]?.shares === 0) delete positions[symbol];
  }

  return {
    cashCents,
    realizedCents,
    buyingPowerCents: cashCents - reservedCents,
    positions,
    lockedShares,
    gainByOrder,
  };
}

export function sharesHeld(account: Account, symbol: string): number {
  return account.positions[symbol]?.shares ?? 0;
}

export function sellableShares(account: Account, symbol: string): number {
  return sharesHeld(account, symbol) - (account.lockedShares[symbol] ?? 0);
}

export type Valuation = {
  valueCents: number;
  positionsCents: number;
  unrealizedCents: number;
  totalGainCents: number;
};

export function valueAccount(account: Account, prices: Prices): Valuation {
  let positionsCents = 0;
  let costCents = 0;
  for (const position of Object.values(account.positions)) {
    positionsCents += position.shares * (prices[position.symbol] ?? 0);
    costCents += position.costCents;
  }
  const unrealizedCents = positionsCents - costCents;
  return {
    valueCents: account.cashCents + positionsCents,
    positionsCents,
    unrealizedCents,
    totalGainCents: unrealizedCents + account.realizedCents,
  };
}

/**
 * Today's gain per symbol: shares held since yesterday are measured from the previous close,
 * shares traded today from their own fill price. So placing an order never changes the total by itself.
 */
export function dayGains(
  orders: readonly Order[],
  prices: Prices,
  prevCloses: Prices,
  dayStart: number,
): Record<string, number> {
  const gains: Record<string, number> = {};
  for (const order of orders) {
    if (order.status !== 'filled') continue;
    const price = prices[order.symbol] ?? 0;
    const filledToday = (order.filledAt ?? order.createdAt) >= dayStart;
    const from = filledToday ? (order.fillCents ?? 0) : (prevCloses[order.symbol] ?? 0);
    const shares = order.side === 'buy' ? order.shares : -order.shares;
    gains[order.symbol] = (gains[order.symbol] ?? 0) + shares * (price - from);
  }
  return gains;
}
