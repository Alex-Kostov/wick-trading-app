import { create } from 'zustand';

import { newTicket } from '@/domain/ticket';
import type { Side } from '@/domain/types';
import type { Ticket } from '@/domain/validation';
import type { Timeframe } from '@/market/stocks';

export type ChartMode = 'candles' | 'line';
export type OrderTab = 'open' | 'history';

type Toast = { id: number; text: string; undo?: () => void };

type Session = {
  /** The stock being looked at. It moves on every tick. */
  symbol: string;
  timeframe: Timeframe;
  chartMode: ChartMode;
  orderTab: OrderTab;
  ticket: Ticket | null;
  toast: Toast | null;

  openStock: (symbol: string) => void;
  startTicket: (symbol: string, side: Side) => void;
  editTicket: (edit: (ticket: Ticket) => Ticket) => void;
  clearTicket: () => void;
  say: (text: string, undo?: () => void) => void;
  hideToast: () => void;
};

const TOAST_MS = 3_500;
export const UNDO_MS = 6_000;

let toastTimer: ReturnType<typeof setTimeout> | undefined;
let toastId = 0;

/** What the person is doing right now. None of it is saved. */
export const useSession = create<Session>()((set, get) => ({
  symbol: 'NVLT',
  timeframe: '1D',
  chartMode: 'candles',
  orderTab: 'open',
  ticket: null,
  toast: null,

  openStock: (symbol) => {
    if (get().symbol !== symbol) set({ symbol, chartMode: 'candles' });
  },
  startTicket: (symbol, side) => set({ symbol, ticket: newTicket(symbol, side) }),
  editTicket: (edit) => set(({ ticket }) => ({ ticket: ticket && edit(ticket) })),
  clearTicket: () => set({ ticket: null }),
  say: (text, undo) => {
    clearTimeout(toastTimer);
    set({ toast: { id: ++toastId, text, undo } });
    toastTimer = setTimeout(() => set({ toast: null }), undo ? UNDO_MS : TOAST_MS);
  },
  hideToast: () => {
    clearTimeout(toastTimer);
    set({ toast: null });
  },
}));
