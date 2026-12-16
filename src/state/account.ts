import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { type Account, deriveAccount } from '@/domain/account';
import { cancelOrder, canRestore, createOrder, fillReached, type NewOrder, restoreOrder } from '@/domain/orders';
import type { Order, Prices } from '@/domain/types';
import { seedOrders } from '@/market/seedOrders';
import { DEFAULT_WATCHLIST } from '@/market/stocks';
import type { Scheme } from '@/theme/tokens';

import { scenario } from './launch';

type Saved = {
  orders: readonly Order[];
  watchlist: readonly string[];
  theme: Scheme | 'system';
};

type Actions = {
  place: (order: NewOrder, priceCents: number) => Order;
  /** Fills every limit order the prices reach. Returns the ones that filled. */
  fillAt: (prices: Prices) => Order[];
  cancel: (id: string) => void;
  /** Puts a cancelled order back. Returns false when its cash or shares are no longer free. */
  undoCancel: (id: string) => boolean;
  toggleWatch: (symbol: string) => void;
  setTheme: (theme: Saved['theme']) => void;
};

/** Later than every earlier event, so the order of fills survives a device clock that jumps back. */
function nextStamp(orders: readonly Order[]): number {
  const latest = orders.reduce((max, o) => Math.max(max, o.createdAt, o.filledAt ?? 0, o.cancelledAt ?? 0), 0);
  return Math.max(Date.now(), latest + 1);
}

const isSaved = (value: unknown): value is Saved => {
  const saved = value as Partial<Saved> | null | undefined;
  return Array.isArray(saved?.orders) && Array.isArray(saved.watchlist) && typeof saved.theme === 'string';
};

export const useAccountStore = create<Saved & Actions>()(
  persist(
    (set, get) => ({
      orders: scenario === 'empty' ? [] : seedOrders(new Date()),
      watchlist: DEFAULT_WATCHLIST,
      theme: 'system',

      place: (input, priceCents) => {
        const { orders } = get();
        const order = createOrder(String(orders.length + 1), input, priceCents, nextStamp(orders));
        set({ orders: [...orders, order] });
        return order;
      },
      fillAt: (prices) => {
        const { orders } = get();
        const result = fillReached(orders, prices, nextStamp(orders));
        if (result.filled.length > 0) set({ orders: result.orders });
        return result.filled;
      },
      cancel: (id) => set(({ orders }) => ({ orders: cancelOrder(orders, id, nextStamp(orders)) })),
      undoCancel: (id) => {
        const { orders } = get();
        const order = orders.find((o) => o.id === id);
        if (!order || !canRestore(order, accountOf(orders))) return false;
        set({ orders: restoreOrder(orders, id) });
        return true;
      },
      toggleWatch: (symbol) =>
        set(({ watchlist }) => ({
          watchlist: watchlist.includes(symbol) ? watchlist.filter((s) => s !== symbol) : [...watchlist, symbol],
        })),
      setTheme: (theme) => set({ theme }),
    }),
    {
      // The empty scenario has its own storage, so trying it never touches the real demo account.
      name: scenario === 'empty' ? 'wick-empty' : 'wick',
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ orders, watchlist, theme }): Saved => ({ orders, watchlist, theme }),
      merge: (saved, current) => (isSaved(saved) ? { ...current, ...saved } : current),
    },
  ),
);

const derived = new WeakMap<readonly Order[], Account>();

/** The account behind a list of orders, worked out once per list. */
export function accountOf(orders: readonly Order[]): Account {
  let account = derived.get(orders);
  if (!account) {
    account = deriveAccount(orders);
    derived.set(orders, account);
  }
  return account;
}

export const useAccount = (): Account => useAccountStore((s) => accountOf(s.orders));
