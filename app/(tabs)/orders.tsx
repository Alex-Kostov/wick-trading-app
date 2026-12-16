import { ScrollView, StyleSheet, View } from 'react-native';

import { percent, plain, signedUsd, usd } from '@/domain/money';
import { closedOrders, openOrders } from '@/domain/orders';
import type { Order } from '@/domain/types';
import { localDayLabel } from '@/market/clock';
import { useAccount, useAccountStore } from '@/state/account';
import { usePrice } from '@/state/market';
import { useSession } from '@/state/session';
import { GUTTER, sideTone, tone } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Pill } from '@/ui/Button';
import { useScreen } from '@/ui/DeviceFrame';
import { Screen, TabHeader } from '@/ui/Screen';
import { TextTabs } from '@/ui/Tabs';
import { Money, Text } from '@/ui/Text';

const sideName = (order: Order) => (order.side === 'buy' ? 'Buy' : 'Sell');

/** Cancels at once and offers Undo. The cash or shares may be in use by then, so Undo can be refused. */
function cancelWithUndo(id: string): void {
  const { cancel, undoCancel } = useAccountStore.getState();
  const { say } = useSession.getState();
  cancel(id);
  say('Order cancelled', () => {
    if (!undoCancel(id)) say('That order no longer fits your account.');
  });
}

export default function OrdersScreen() {
  const colors = useTheme();
  const orders = useAccountStore((s) => s.orders);
  const tab = useSession((s) => s.orderTab);
  const open = openOrders(orders);
  return (
    <Screen>
      <TabHeader title="Orders" />
      <TextTabs
        options={[
          { value: 'open', label: `Open (${open.length})` },
          { value: 'history', label: 'History' },
        ]}
        value={tab}
        onChange={(orderTab) => useSession.setState({ orderTab })}
        style={[styles.tabs, { borderBottomColor: colors.line }]}
      />
      <ScrollView style={styles.fill}>
        {tab === 'open' ? (
          open.map((order) => <OpenOrder key={order.id} order={order} />)
        ) : (
          <History orders={closedOrders(orders)} />
        )}
        {tab === 'open' && open.length === 0 && (
          <Text size={15} leading={1.45} color="muted" style={styles.empty}>
            No open orders. Limit orders wait here until the price reaches your limit.
          </Text>
        )}
      </ScrollView>
    </Screen>
  );
}

const MARK_INSET = 8;
const DOT = 10;

/** How far the price still has to travel: the bar is the limit, the dot is the price now. */
function Distance({ order, away }: { order: Order; away: number }) {
  const colors = useTheme();
  const track = useScreen().width - 2 * GUTTER;
  const gap = Math.min(track - 50, 24 + away * 2_400);
  const isBuy = order.side === 'buy';
  const limitX = isBuy ? MARK_INSET : track - MARK_INSET;
  const priceX = isBuy ? limitX + gap : limitX - gap;
  const color = colors[sideTone(order.side)];
  return (
    <View aria-hidden style={styles.distance}>
      <View style={[styles.track, styles.wholeTrack, { backgroundColor: colors.line }]} />
      <View style={[styles.track, { left: Math.min(limitX, priceX), width: gap, backgroundColor: color }]} />
      <View style={[styles.limit, { left: limitX - 1.5, backgroundColor: color }]} />
      <View
        style={[
          styles.dot,
          { left: priceX - DOT / 2, backgroundColor: colors.accent, borderColor: colors.accentText },
        ]}
      />
    </View>
  );
}

function OpenOrder({ order }: { order: Order }) {
  const colors = useTheme();
  const price = usePrice(order.symbol);
  const limit = order.limitCents ?? 0;
  const away = Math.abs(limit / price - 1);
  return (
    <View testID={`open-${order.id}`} style={[styles.order, { borderBottomColor: colors.line }]}>
      <View style={styles.spread}>
        <Text size={18} weight={700} style={styles.shrink}>
          <Text size={18} weight={700} color={sideTone(order.side)}>
            {sideName(order)}
          </Text>
          {` ${order.shares} ${order.symbol}`}
        </Text>
        <Money size={15} weight={500}>
          {usd(order.shares * limit)}
        </Money>
      </View>
      <Distance order={order} away={away} />
      <View style={[styles.spread, styles.wrap]}>
        <Text size={14} color="muted">
          Limit <Money size={14}>{usd(limit)}</Money>
        </Text>
        <Text size={14} color="muted">
          Now <Money size={14}>{usd(price)}</Money>
        </Text>
        <Text size={14} color="muted">
          {`${percent(away, 1)}% away`}
        </Text>
      </View>
      <View style={styles.spread}>
        <Text size={13} color="muted">
          {`Placed ${localDayLabel(order.createdAt)}`}
        </Text>
        <Pill
          label="Cancel order"
          accessibilityLabel={`Cancel order to ${order.side} ${order.shares} ${order.symbol}`}
          onPress={() => cancelWithUndo(order.id)}
          style={[styles.cancel, { backgroundColor: colors.surface }]}
        />
      </View>
    </View>
  );
}

function History({ orders }: { orders: readonly Order[] }) {
  const colors = useTheme();
  const { gainByOrder } = useAccount();
  if (orders.length === 0) {
    return (
      <Text size={15} leading={1.45} color="muted" style={styles.empty}>
        No orders yet. Filled and cancelled orders show up here.
      </Text>
    );
  }
  return orders.map((order) => {
    const filled = order.status === 'filled';
    const gain = gainByOrder[order.id];
    const date = localDayLabel(order.filledAt ?? order.createdAt);
    const price = filled ? `, filled at ${plain(order.fillCents ?? 0)}` : ` at ${plain(order.limitCents ?? 0)}`;
    return (
      <View
        key={order.id}
        testID={`closed-${order.id}`}
        accessible
        style={[styles.closed, { borderBottomColor: colors.line }]}
      >
        <View style={styles.spread}>
          <Text weight={700} style={styles.shrink}>
            <Text weight={700} color={sideTone(order.side)}>
              {sideName(order)}
            </Text>
            {` ${order.shares} ${order.symbol}`}
          </Text>
          <Money size={15} weight={500} color={filled ? 'text' : 'muted'}>
            {filled ? usd(order.shares * (order.fillCents ?? 0)) : 'Cancelled'}
          </Money>
        </View>
        <View style={styles.spread}>
          <Text size={13} color="muted" style={styles.shrink}>
            {`${date}, ${order.type}${price}`}
          </Text>
          {gain !== undefined && (
            <Money size={13} color={tone(gain)} style={styles.whole}>
              {`${signedUsd(gain)} P&L`}
            </Money>
          )}
        </View>
      </View>
    );
  });
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  tabs: { paddingHorizontal: 8, borderBottomWidth: 1 },
  empty: { paddingVertical: 32, paddingHorizontal: GUTTER },
  order: { gap: 12, paddingTop: 18, paddingHorizontal: GUTTER, paddingBottom: 14, borderBottomWidth: 1 },
  spread: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  wrap: { flexWrap: 'wrap', rowGap: 4 },
  shrink: { flexShrink: 1 },
  whole: { flexShrink: 0 },
  distance: { height: 14 },
  track: { position: 'absolute', top: 6, height: 2 },
  wholeTrack: { left: 0, right: 0 },
  limit: { position: 'absolute', top: 0, width: 3, height: 14 },
  dot: { position: 'absolute', top: 2, width: DOT, height: DOT, borderRadius: DOT / 2, borderWidth: 1.5 },
  cancel: { paddingHorizontal: 18 },
  closed: { gap: 4, paddingVertical: 13, paddingHorizontal: GUTTER, borderBottomWidth: 1 },
});
