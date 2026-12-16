import { router } from 'expo-router';

import type { Side } from '@/domain/types';
import { useSession } from '@/state/session';

export function openStock(symbol: string): void {
  useSession.getState().openStock(symbol);
  router.push({ pathname: '/stock/[symbol]', params: { symbol } });
}

export function openTicket(symbol: string, side: Side): void {
  useSession.getState().startTicket(symbol, side);
  router.push({ pathname: '/order/ticket', params: { symbol, side } });
}

// These go to a named screen rather than one step back. After a page refresh or a direct link
// there may be nothing to step back to, or something unrelated.

export function returnToStock(symbol: string): void {
  router.dismissTo({ pathname: '/stock/[symbol]', params: { symbol } });
}

export function returnToTicket(symbol: string, side: Side): void {
  router.dismissTo({ pathname: '/order/ticket', params: { symbol, side } });
}

/** Back to the tab the stock was opened from, or Markets after a direct link. */
export function leaveStock(): void {
  if (router.canDismiss()) router.dismiss();
  else router.replace('/markets');
}
