export type Side = 'buy' | 'sell';
export type OrderType = 'market' | 'limit';
export type OrderStatus = 'open' | 'filled' | 'cancelled';

/** Prices are whole cents. `t` is the start of the candle, `v` is relative volume. */
export type Candle = { t: number; o: number; h: number; l: number; c: number; v: number };

export type Stock = {
  symbol: string;
  name: string;
  seedCents: number;
  prevCloseCents: number;
  volatility: number;
};

export type Order = {
  id: string;
  symbol: string;
  side: Side;
  type: OrderType;
  shares: number;
  limitCents?: number;
  fillCents?: number;
  status: OrderStatus;
  createdAt: number;
  filledAt?: number;
  cancelledAt?: number;
};

/** Current price per symbol, in cents. */
export type Prices = Readonly<Record<string, number>>;
