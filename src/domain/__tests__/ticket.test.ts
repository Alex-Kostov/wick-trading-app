import { deriveAccount } from '../account';
import { type Key, newTicket, pressKey, withShareOf, withType } from '../ticket';
import { checkTicket, OFFLINE_MESSAGE, type Ticket } from '../validation';
import { seedOrders } from '@/market/seedOrders';

const account = deriveAccount(seedOrders(new Date(2026, 11, 16)));
const PRICE = 18_420;

const type = (ticket: Ticket, keys: string) =>
  keys.split(' ').reduce((t, key) => pressKey(t, key as Key), ticket);
const ticket = (patch: Partial<Ticket>): Ticket => ({ ...newTicket('NVLT', 'buy'), ...patch });

describe('keypad', () => {
  it('types shares, up to five digits, without leading zeros', () => {
    expect(type(newTicket('NVLT', 'buy'), '0 1 2').shares).toBe('12');
    expect(type(newTicket('NVLT', 'buy'), '1 2 3 4 5 6').shares).toBe('12345');
  });

  it('allows whole shares only', () => {
    const before = newTicket('NVLT', 'buy');
    expect(pressKey(before, '.')).toBe(before);
  });

  it('types a price with two decimals at most', () => {
    const limit = ticket({ type: 'limit', field: 'limit' });
    expect(type(limit, '1 7 6 . 5 0 9').limit).toBe('176.50');
    expect(type(limit, '. 5').limit).toBe('0.5');
    expect(type(limit, '1 . .').limit).toBe('1.');
    expect(type(limit, '1 2 3 4 5 6 7 8').limit).toBe('1234567');
  });

  it('replaces a fresh value, but delete edits it', () => {
    const limit = withType(newTicket('NVLT', 'buy'), 'limit', PRICE);
    expect(limit).toMatchObject({ limit: '184.20', field: 'limit', fresh: true });
    expect(pressKey(limit, '9').limit).toBe('9');
    expect(pressKey(limit, 'del').limit).toBe('184.2');
  });

  it('keeps a typed limit when switching type and back', () => {
    const limit = ticket({ type: 'limit', limit: '170' });
    const back = withType(withType(limit, 'market', PRICE), 'limit', PRICE);
    expect(back.limit).toBe('170');
  });

  it('fills in a part of the most you can trade', () => {
    expect(withShareOf(newTicket('NVLT', 'buy'), 51, 0.25).shares).toBe('12');
    expect(withShareOf(newTicket('NVLT', 'buy'), 51, 1).shares).toBe('51');
    expect(withShareOf(newTicket('NVLT', 'buy'), -3, 1).shares).toBe('0');
  });
});

describe('checkTicket', () => {
  it('asks for what is missing', () => {
    expect(checkTicket(ticket({}), account, PRICE).hint).toBe('Enter how many shares.');
    expect(checkTicket(ticket({ type: 'limit', shares: '5' }), account, PRICE).hint).toBe('Set the price you want.');
    expect(checkTicket(ticket({}), account, PRICE).ok).toBe(false);
  });

  it('accepts exactly the most you can buy and refuses one more', () => {
    const { maxShares } = checkTicket(ticket({}), account, PRICE);
    expect(maxShares).toBe(51);
    expect(checkTicket(ticket({ shares: '51' }), account, PRICE)).toMatchObject({
      ok: true,
      hint: 'Fills right away at the next price.',
    });
    expect(checkTicket(ticket({ shares: '52' }), account, PRICE)).toMatchObject({
      ok: false,
      error: 'That is $100.30 over your buying power. You can buy up to 51 shares.',
    });
  });

  it('uses the limit price, not the market, for a limit buy', () => {
    const check = checkTicket(ticket({ type: 'limit', limit: '100', shares: '94' }), account, PRICE);
    expect(check).toMatchObject({ ok: true, totalCents: 940_000, maxShares: 94 });
    expect(check.hint).toBe('Waits until NVLT drops to $100.00.');
  });

  it('counts one share as one share', () => {
    const poor = { ...account, buyingPowerCents: PRICE };
    expect(checkTicket(ticket({ shares: '2' }), poor, PRICE).error).toContain('up to 1 share.');
  });

  it('will not sell more than you own', () => {
    expect(checkTicket(ticket({ side: 'sell', shares: '41' }), account, PRICE).error).toBe('You can sell up to 40 shares.');
    expect(checkTicket(ticket({ side: 'sell', shares: '40' }), account, PRICE).ok).toBe(true);
  });

  it('will not sell shares that an open order holds', () => {
    const check = checkTicket(ticket({ symbol: 'HGRD', side: 'sell', shares: '41' }), account, 6_248);
    expect(check.error).toBe('You can sell up to 40 shares. The rest are in an open order.');
  });

  it('says when a limit fills right away', () => {
    const buy = checkTicket(ticket({ type: 'limit', limit: '184.20', shares: '1' }), account, PRICE);
    expect(buy).toMatchObject({ ok: true, fillsNow: true });
    expect(buy.hint).toBe('Your limit already meets the market, so this fills right away.');
    const sell = checkTicket(ticket({ side: 'sell', type: 'limit', limit: '190', shares: '1' }), account, PRICE);
    expect(sell).toMatchObject({ ok: true, fillsNow: false, hint: 'Waits until NVLT rises to $190.00.' });
  });

  it('blocks everything while offline', () => {
    expect(checkTicket(ticket({ shares: '1' }), account, PRICE, true)).toMatchObject({ ok: false, error: OFFLINE_MESSAGE });
  });
});
