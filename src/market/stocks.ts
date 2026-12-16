import type { Stock } from '@/domain/types';

export const TIMEFRAMES = ['1D', '1W', '1M', '3M', '1Y'] as const;
export type Timeframe = (typeof TIMEFRAMES)[number];

/** Change over each longer range, used to pin where its history starts. */
type Returns = Record<Exclude<Timeframe, '1D'>, number>;

/** Invented companies, prices and volumes. */
export type MockStock = Stock & { returns: Returns; volume: string };

export const STOCKS: readonly MockStock[] = [
  { symbol: 'NVLT', name: 'Novalight Chips', seedCents: 18420, prevCloseCents: 17985, volatility: 1.1, volume: '4.2M', returns: { '1W': 0.031, '1M': 0.09, '3M': 0.27, '1Y': 0.48 } },
  { symbol: 'KYTE', name: 'Kyte Mobility', seedCents: 24106, prevCloseCents: 23640, volatility: 1.3, volume: '2.8M', returns: { '1W': 0.012, '1M': 0.05, '3M': 0.14, '1Y': 0.22 } },
  { symbol: 'HGRD', name: 'Helio Grid', seedCents: 6248, prevCloseCents: 6310, volatility: 1, volume: '1.9M', returns: { '1W': -0.028, '1M': -0.045, '3M': -0.09, '1Y': 0.06 } },
  { symbol: 'PXLH', name: 'Pixel Harbor Games', seedCents: 9214, prevCloseCents: 9007, volatility: 1.2, volume: '1.4M', returns: { '1W': 0.022, '1M': 0.09, '3M': 0.21, '1Y': 0.35 } },
  { symbol: 'OFRT', name: 'Orbit Freight', seedCents: 3872, prevCloseCents: 3815, volatility: 0.8, volume: '3.1M', returns: { '1W': 0.008, '1M': 0.03, '3M': -0.02, '1Y': 0.11 } },
  { symbol: 'VGNX', name: 'Vital Genomics', seedCents: 11735, prevCloseCents: 12102, volatility: 1.4, volume: '2.2M', returns: { '1W': -0.041, '1M': -0.07, '3M': 0.05, '1Y': -0.12 } },
  { symbol: 'NBRW', name: 'Northbrew Coffee', seedCents: 5490, prevCloseCents: 5462, volatility: 0.6, volume: '1.1M', returns: { '1W': 0.004, '1M': 0.012, '3M': 0.04, '1Y': 0.09 } },
  { symbol: 'RIVT', name: 'Rivet Works', seedCents: 14675, prevCloseCents: 14790, volatility: 0.7, volume: '0.9M', returns: { '1W': -0.006, '1M': 0.02, '3M': 0.07, '1Y': 0.18 } },
];

const bySymbol = new Map(STOCKS.map((stock) => [stock.symbol, stock]));

export const findStock = (symbol: string): MockStock | undefined => bySymbol.get(symbol);

export const SEED_PRICES: Record<string, number> = Object.fromEntries(STOCKS.map((s) => [s.symbol, s.seedCents]));
export const PREV_CLOSES: Record<string, number> = Object.fromEntries(STOCKS.map((s) => [s.symbol, s.prevCloseCents]));

export const DEFAULT_WATCHLIST = ['NVLT', 'KYTE', 'HGRD', 'PXLH', 'OFRT', 'VGNX', 'NBRW'];
