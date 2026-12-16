import { toKeypad } from './money';
import type { OrderType, Side } from './types';
import type { Ticket } from './validation';

export const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'del'] as const;
export type Key = (typeof KEYS)[number];

const MAX_SHARE_DIGITS = 5;
const MAX_PRICE_DIGITS = 7;

export function newTicket(symbol: string, side: Side): Ticket {
  return { symbol, side, type: 'market', shares: '', limit: '', field: 'shares', fresh: true };
}

export function withType(ticket: Ticket, type: OrderType, priceCents: number): Ticket {
  return type === 'limit'
    ? { ...ticket, type, limit: ticket.limit || toKeypad(priceCents), field: 'limit', fresh: true }
    : { ...ticket, type, field: 'shares', fresh: true };
}

export function withShareOf(ticket: Ticket, maxShares: number, fraction: number): Ticket {
  const shares = Math.max(0, Math.floor(maxShares * fraction));
  return { ...ticket, shares: String(shares), field: 'shares', fresh: true };
}

export function pressKey(ticket: Ticket, key: Key): Ticket {
  const { field } = ticket;
  const typed = ticket.fresh ? '' : ticket[field];
  const write = (value: string): Ticket => ({ ...ticket, [field]: value, fresh: false });

  if (key === 'del') return write(ticket[field].slice(0, -1));
  if (key === '.') {
    if (field !== 'limit' || typed.includes('.')) return ticket;
    return write((typed || '0') + '.');
  }
  const full =
    field === 'shares'
      ? typed.length >= MAX_SHARE_DIGITS
      : /\.\d\d$/.test(typed) || typed.replace('.', '').length >= MAX_PRICE_DIGITS;
  if (full) return ticket;
  return write(typed === '0' ? key : typed + key);
}
