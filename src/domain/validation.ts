import { type Account, sellableShares } from './account';
import { parseCents, usd } from './money';
import { limitIsMet } from './orders';
import type { OrderType, Side } from './types';

/** What the person has typed so far. Quantities stay text so the keypad can edit them. */
export type Ticket = {
  symbol: string;
  side: Side;
  type: OrderType;
  shares: string;
  limit: string;
  field: 'shares' | 'limit';
  /** The next key replaces the field instead of adding to it. */
  fresh: boolean;
};

export type TicketCheck = {
  ok: boolean;
  /** Set when the order cannot be placed as typed. */
  error: string;
  /** What is missing, or what will happen. */
  hint: string;
  shares: number;
  /** Limit price, or the market price for a market order. */
  atCents: number;
  totalCents: number;
  /** Most shares this side could trade right now. */
  maxShares: number;
  sellable: number;
  /** True when a limit order would fill at once. */
  fillsNow: boolean;
};

export const OFFLINE_MESSAGE = "You're offline. You can place orders when you're back.";

const count = (n: number) => n + (n === 1 ? ' share' : ' shares');

export function checkTicket(
  ticket: Ticket,
  account: Account,
  priceCents: number,
  offline = false,
): TicketCheck {
  const isBuy = ticket.side === 'buy';
  const isLimit = ticket.type === 'limit';
  const shares = Number(ticket.shares) || 0;
  const limitCents = parseCents(ticket.limit);
  const atCents = isLimit ? limitCents : priceCents;
  const totalCents = shares * atCents;
  const sellable = sellableShares(account, ticket.symbol);
  const affordable = atCents > 0 ? Math.max(0, Math.floor(account.buyingPowerCents / atCents)) : 0;
  const maxShares = isBuy ? affordable : sellable;
  const fillsNow = isLimit && limitIsMet(ticket.side, limitCents, priceCents);

  let error = '';
  let hint = '';
  if (offline) {
    error = OFFLINE_MESSAGE;
  } else if (isLimit && limitCents === 0) {
    hint = 'Set the price you want.';
  } else if (shares === 0) {
    hint = 'Enter how many shares.';
  } else if (isBuy && totalCents > account.buyingPowerCents) {
    const over = usd(totalCents - account.buyingPowerCents);
    error = `That is ${over} over your buying power. You can buy up to ${count(maxShares)}.`;
  } else if (!isBuy && shares > sellable) {
    const locked = (account.lockedShares[ticket.symbol] ?? 0) > 0;
    error = `You can sell up to ${count(sellable)}.${locked ? ' The rest are in an open order.' : ''}`;
  }

  const ok = error === '' && hint === '';
  if (ok) {
    if (!isLimit) hint = 'Fills right away at the next price.';
    else if (fillsNow) hint = 'Your limit already meets the market, so this fills right away.';
    else hint = `Waits until ${ticket.symbol}${isBuy ? ' drops to ' : ' rises to '}${usd(limitCents)}.`;
  }

  return { ok, error, hint, shares, atCents, totalCents, maxShares, sellable, fillsNow };
}
