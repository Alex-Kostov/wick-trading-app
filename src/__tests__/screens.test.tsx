import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { TICK_MS } from '@/market/engine';
import { seedOrders } from '@/market/seedOrders';
import { accountOf, useAccountStore } from '@/state/account';
import { runTick, useMarket } from '@/state/market';
import { UNDO_MS, useSession } from '@/state/session';
import { Toast } from '@/ui/Toast';

import OrdersScreen from '../../app/(tabs)/orders';
import ReviewRoute from '../../app/order/review';
import TicketRoute from '../../app/order/ticket';

const mockParams = { symbol: 'NVLT', side: 'buy' };

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('expo-haptics', () => ({
  selectionAsync: () => Promise.resolve(),
  notificationAsync: () => Promise.resolve(),
  NotificationFeedbackType: { Success: 'success' },
}));
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: jest.fn(), dismissTo: jest.fn() },
  useLocalSearchParams: () => mockParams,
  Redirect: () => null,
}));

const setPrice = (symbol: string, priceCents: number) =>
  useMarket.setState(({ quotes }) => ({ quotes: { ...quotes, [symbol]: { priceCents, direction: 0 } } }));

const message = () => screen.getByTestId('ticket-message');
const press = async (...labels: string[]) => {
  for (const label of labels) await fireEvent.press(screen.getByRole('button', { name: label }));
};

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers();
  useAccountStore.setState({ orders: seedOrders(new Date()) });
  useSession.setState({ ticket: null, toast: null, orderTab: 'open', symbol: 'NVLT' });
  useMarket.setState({ status: 'open' });
  setPrice('NVLT', 18_420);
  setPrice('HGRD', 6_248);
});
afterEach(() => jest.useRealTimers());

describe('ticket', () => {
  it('explains what is missing, then what is wrong, then what will happen', async () => {
    await render(<TicketRoute />);
    expect(message()).toHaveTextContent('Enter how many shares.');

    await press('5', '2');
    expect(message()).toHaveTextContent(
      'That is $100.30 over your buying power. You can buy up to 51 shares.',
    );
    expect(screen.getByRole('button', { name: 'Review order' })).toBeDisabled();

    await press('Delete');
    expect(message()).toHaveTextContent('Fills right away at the next price.');
    await press('Review order');
    expect(router.push).toHaveBeenCalledWith('/order/review');
  });

  it('covers limit messages', async () => {
    await render(<TicketRoute />);
    await press('1', 'Limit');
    expect(message()).toHaveTextContent('Your limit already meets the market, so this fills right away.');
    await press('1', '7', '0');
    expect(message()).toHaveTextContent('Waits until NVLT drops to $170.00.');
    await press('Delete', 'Delete', 'Delete');
    expect(message()).toHaveTextContent('Set the price you want.');
  });

  it('will not sell more than you own', async () => {
    await render(<TicketRoute />);
    await press('Sell', '4', '1');
    expect(message()).toHaveTextContent('You can sell up to 40 shares.');
    await press('Max');
    expect(message()).toHaveTextContent('Fills right away at the next price.');
  });
});

describe('review', () => {
  const reviewMax = () =>
    useSession.setState({
      ticket: { symbol: 'NVLT', side: 'buy', type: 'market', shares: '51', limit: '', field: 'shares', fresh: true },
    });

  it('places the order once, at the price of that moment', async () => {
    reviewMax();
    await render(<ReviewRoute />);
    await act(() => setPrice('NVLT', 18_400));
    await press('Confirm buy', 'Confirm buy');
    const orders = useAccountStore.getState().orders;
    expect(orders).toHaveLength(11);
    expect(orders.at(-1)).toMatchObject({ status: 'filled', shares: 51, fillCents: 18_400 });
    expect(router.replace).toHaveBeenCalledWith({ pathname: '/order/receipt', params: { id: '11' } });
  });

  it('goes back to the ticket when the price moved and the order no longer fits', async () => {
    reviewMax();
    await render(<ReviewRoute />);
    await act(() => setPrice('NVLT', 18_600));
    await press('Confirm buy');
    expect(useAccountStore.getState().orders).toHaveLength(10);
    expect(router.replace).not.toHaveBeenCalled();
    expect(router.dismissTo).toHaveBeenCalledWith({
      pathname: '/order/ticket',
      params: { symbol: 'NVLT', side: 'buy' },
    });
  });
});

describe('orders', () => {
  const show = () =>
    render(
      <>
        <OrdersScreen />
        <Toast />
      </>,
    );
  const CANCEL = 'Cancel order to buy 10 NVLT';

  it('cancels at once and puts the order back on Undo', async () => {
    await show();
    await press(CANCEL);
    expect(screen.getByText('Open (1)')).toBeTruthy();
    await press('Undo');
    expect(screen.getByText('Open (2)')).toBeTruthy();
    expect(screen.queryByText('Order cancelled')).toBeNull();
  });

  it('offers Undo for 6 seconds', async () => {
    await show();
    await press(CANCEL);
    await act(() => jest.advanceTimersByTime(UNDO_MS - 1));
    expect(screen.getByText('Undo')).toBeTruthy();
    await act(() => jest.advanceTimersByTime(1));
    expect(screen.queryByText('Undo')).toBeNull();
  });

  it('refuses Undo once the cash is spent', async () => {
    await show();
    await press(CANCEL);
    await act(() => {
      useAccountStore.getState().place({ symbol: 'NVLT', side: 'buy', type: 'market', shares: 60 }, 18_420);
    });
    await press('Undo');
    expect(screen.getByText('Open (1)')).toBeTruthy();
    expect(screen.getByText('That order no longer fits your account.')).toBeTruthy();
    expect(accountOf(useAccountStore.getState().orders).buyingPowerCents).toBeGreaterThanOrEqual(0);
  });
});

describe('market', () => {
  it('keeps its own clock, whatever the real time is', () => {
    const { now } = useMarket.getState();
    jest.setSystemTime(Date.now() + 5 * 3_600_000);
    runTick();
    expect(useMarket.getState().now).toBe(now + TICK_MS);
  });

  it('fills a waiting limit on the tick that reaches it and says so', () => {
    setPrice('NVLT', 17_600);
    runTick();
    const order = useAccountStore.getState().orders.find((o) => o.id === '10');
    expect(order?.status).toBe('filled');
    expect(order?.fillCents).toBe(useMarket.getState().quotes['NVLT']?.priceCents);
    expect(useSession.getState().toast?.text).toMatch(/^Bought 10 NVLT at \$17\d\.\d\d$/);
  });
});

describe('after a restart', () => {
  it('reads back exactly what was saved', async () => {
    const { place, cancel } = useAccountStore.getState();
    place({ symbol: 'KYTE', side: 'buy', type: 'market', shares: 3 }, 24_111);
    cancel('9');
    const before = useAccountStore.getState().orders;
    const saved = await AsyncStorage.getItem('wick');

    useAccountStore.setState({ orders: [] });
    await AsyncStorage.setItem('wick', saved!);
    await useAccountStore.persist.rehydrate();
    expect(useAccountStore.getState().orders).toEqual(before);
  });

  it('starts fresh when the saved data is damaged', async () => {
    const before = useAccountStore.getState().orders;
    await AsyncStorage.setItem('wick', JSON.stringify({ state: { orders: 'oops' }, version: 1 }));
    await useAccountStore.persist.rehydrate();
    expect(useAccountStore.getState().orders).toEqual(before);
  });
});
