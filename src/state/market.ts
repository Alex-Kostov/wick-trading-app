import { useNetworkState } from 'expo-network';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { create } from 'zustand';

import { usd } from '@/domain/money';
import type { Order } from '@/domain/types';
import { startOfLocalDay, tradingDay } from '@/market/clock';
import { type Market, openMarket, pricesOf, type Quote, tick, TICK_MS } from '@/market/engine';
import type { StockSeries } from '@/market/series';
import { notifyFill } from '@/ui/haptics';

import { useAccountStore } from './account';
import { scenario } from './launch';
import { useSession } from './session';

type Status = 'loading' | 'open' | 'offline';

/**
 * `realTime` is when the latest tick happened, so screens never read the clock while rendering.
 * It is not the market's own `now`, which is pretend and starts every launch mid-afternoon.
 */
export const useMarket = create<Market & { status: Status; realTime: number }>()(() => ({
  ...openMarket(tradingDay(new Date())),
  status: 'loading',
  realTime: Date.now(),
}));

export const useQuote = (symbol: string): Quote => useMarket((s) => s.quotes[symbol]!);
export const usePrice = (symbol: string): number => useMarket((s) => s.quotes[symbol]!.priceCents);
export const useStockSeries = (symbol: string): StockSeries => useMarket((s) => s.series[symbol]!);
/** When the user's day began. Changes once, at midnight. */
export const useToday = (): number => useMarket((s) => startOfLocalDay(s.realTime));
export const useOffline = (): boolean => useMarket((s) => s.status === 'offline');

export const priceNow = (symbol: string): number => useMarket.getState().quotes[symbol]!.priceCents;

const describe = (order: Order) =>
  `${order.side === 'buy' ? 'Bought' : 'Sold'} ${order.shares} ${order.symbol} at ${usd(order.fillCents ?? 0)}`;

/** One step of the whole market, then any limit orders it reaches. */
export function runTick(): void {
  const market = tick(useMarket.getState(), useSession.getState().symbol);
  useMarket.setState({ ...market, realTime: Date.now() });
  const filled = useAccountStore.getState().fillAt(pricesOf(market.quotes));
  if (filled.length === 0) return;
  notifyFill();
  useSession.getState().say(filled.map(describe).join('. '));
}

/** How long the pretend first download of prices takes. */
const LOADING_MS = 700;

/** Runs the one timer in the app. It stops in the background and while offline. */
export function useMarketEngine(): void {
  const network = useNetworkState();
  const offline = scenario === 'offline' || network.isConnected === false;
  const status = useMarket((s) => s.status);

  useEffect(() => {
    if (scenario === 'loading') return;
    if (offline) {
      useMarket.setState({ status: 'offline' });
      return;
    }
    const opening = setTimeout(
      () => useMarket.setState({ status: 'open' }),
      useMarket.getState().status === 'loading' ? LOADING_MS : 0,
    );
    return () => clearTimeout(opening);
  }, [offline]);

  useEffect(() => {
    if (status !== 'open') return;
    let timer: ReturnType<typeof setInterval> | undefined;
    const stop = () => clearInterval(timer);
    const start = () => {
      stop();
      timer = setInterval(runTick, TICK_MS);
    };
    if (AppState.currentState !== 'background') start();
    const subscription = AppState.addEventListener('change', (state) => (state === 'active' ? start() : stop()));
    return () => {
      stop();
      subscription.remove();
    };
  }, [status]);
}
