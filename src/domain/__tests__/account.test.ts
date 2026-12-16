import { averageCost, dayGains, deriveAccount, sellableShares, valueAccount } from '../account';
import { usd, signedUsd } from '../money';
import type { Order } from '../types';
import { PREV_CLOSES, SEED_PRICES } from '@/market/stocks';
import { seedOrders } from '@/market/seedOrders';

const NOW = new Date(2026, 11, 16, 15);
const DAY_START = new Date(2026, 11, 16).getTime();
const orders = seedOrders(NOW);

let nextId = 0;
const filled = (side: Order['side'], shares: number, fillCents: number, filledAt = ++nextId): Order => ({
  id: `t${++nextId}`,
  symbol: 'NVLT',
  side,
  type: 'market',
  shares,
  fillCents,
  status: 'filled',
  createdAt: filledAt,
  filledAt,
});

describe('seed check', () => {
  const account = deriveAccount(orders);
  const value = valueAccount(account, SEED_PRICES);

  it.each([
    ['portfolio value', usd(value.valueCents), '$26,591.88'],
    ['cash', usd(account.cashCents), '$11,243.10'],
    ['buying power', usd(account.buyingPowerCents), '$9,478.10'],
    ['unrealized P&L', signedUsd(value.unrealizedCents), '+$1,392.08'],
    ['realized P&L', signedUsd(account.realizedCents), '+$199.80'],
  ])('%s', (_, actual, expected) => {
    expect(actual).toBe(expected);
  });

  it('holds 40 NVLT at an average of $156.55', () => {
    const position = account.positions['NVLT'];
    expect(position?.shares).toBe(40);
    expect(usd(averageCost(position))).toBe('$156.55');
  });

  it('adds up: total gain is unrealized plus realized', () => {
    expect(signedUsd(value.totalGainCents)).toBe('+$1,591.88');
  });
});

describe('deriveAccount', () => {
  it('starts with only the deposit', () => {
    const account = deriveAccount([]);
    expect(account.cashCents).toBe(2_500_000);
    expect(account.buyingPowerCents).toBe(2_500_000);
    expect(account.positions).toEqual({});
    expect(averageCost(account.positions['NVLT'])).toBe(0);
  });

  it('keeps the average when shares are sold', () => {
    const buys = [filled('buy', 10, 10_000), filled('buy', 10, 12_000)];
    const before = deriveAccount(buys).positions['NVLT'];
    const after = deriveAccount([...buys, filled('sell', 5, 15_000)]).positions['NVLT'];
    expect(averageCost(before)).toBe(11_000);
    expect(averageCost(after)).toBe(11_000);
  });

  it('never loses a cent when the average does not divide evenly', () => {
    // 3 shares cost 100.00 in total, so one share is worth a third of a cent too much or too little.
    const list = [
      filled('buy', 1, 3_334),
      filled('buy', 2, 3_333),
      filled('sell', 1, 4_000),
      filled('sell', 1, 4_000),
      filled('sell', 1, 4_000),
    ];
    const account = deriveAccount(list);
    expect(account.positions['NVLT']).toBeUndefined();
    expect(account.realizedCents).toBe(12_000 - 10_000);
    expect(account.cashCents).toBe(2_500_000 + 2_000);
  });

  it('value always equals deposit plus total gain, through any run of trades', () => {
    let seed = 7;
    const random = (max: number) => {
      seed = (seed * 48271) % 2147483647;
      return seed % max;
    };
    const list: Order[] = [];
    for (let i = 0; i < 400; i++) {
      const account = deriveAccount(list);
      const price = 5_000 + random(9_999);
      const held = account.positions['NVLT']?.shares ?? 0;
      const affordable = Math.floor(account.cashCents / price);
      const sell = held > 0 && random(2) === 0;
      const shares = 1 + random(sell ? held : Math.max(1, Math.min(affordable, 20)));
      if (!sell && shares > affordable) continue;
      list.push(filled(sell ? 'sell' : 'buy', shares, price));
      const next = deriveAccount(list);
      const value = valueAccount(next, { NVLT: 8_123 });
      expect(Number.isInteger(next.realizedCents)).toBe(true);
      expect(value.valueCents).toBe(2_500_000 + value.totalGainCents);
    }
    expect(list.length).toBeGreaterThan(200);
  });

  it('applies fills in the order they happened, not the order they were placed', () => {
    const lateFill = { ...filled('sell', 5, 12_000), createdAt: 1, filledAt: 200 };
    const account = deriveAccount([lateFill, filled('buy', 10, 10_000, 100)]);
    expect(account.positions['NVLT']?.shares).toBe(5);
    expect(account.gainByOrder[lateFill.id]).toBe(10_000);
  });

  it('reserves cash for open buys and shares for open sells', () => {
    const account = deriveAccount(orders);
    expect(account.cashCents - account.buyingPowerCents).toBe(10 * 17_650);
    expect(sellableShares(account, 'HGRD')).toBe(40);
    expect(sellableShares(account, 'RIVT')).toBe(0);
  });
});

describe('dayGains', () => {
  it('measures shares held overnight from the previous close', () => {
    const gains = dayGains(orders, SEED_PRICES, PREV_CLOSES, DAY_START);
    expect(gains['NVLT']).toBe(40 * (18_420 - 17_985));
    expect(gains['PXLH']).toBe(25 * (9_214 - 9_007));
  });

  it('does not change when an order fills at the current price', () => {
    const before = dayGains(orders, SEED_PRICES, PREV_CLOSES, DAY_START);
    const noon = DAY_START + 1;
    const after = dayGains(
      [...orders, filled('buy', 7, 18_420, noon), filled('sell', 3, 18_420, noon)],
      SEED_PRICES,
      PREV_CLOSES,
      DAY_START,
    );
    expect(after['NVLT']).toBe(before['NVLT']);
  });

  it('measures shares bought today from their fill price', () => {
    const gains = dayGains([filled('buy', 10, 18_000, DAY_START)], { NVLT: 18_100 }, PREV_CLOSES, DAY_START);
    expect(gains['NVLT']).toBe(1_000);
  });
});
