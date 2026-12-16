import { Redirect, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect } from 'react';
import { BackHandler, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { type Account, averageCost, sharesHeld } from '@/domain/account';
import { percent, signedUsd, usd } from '@/domain/money';
import type { Order } from '@/domain/types';
import { useAccount, useAccountStore } from '@/state/account';
import { usePrice } from '@/state/market';
import { useSession } from '@/state/session';
import { GUTTER, sideTone, tone } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Button } from '@/ui/Button';
import { returnToStock } from '@/ui/navigate';
import { type Fact, FactRows } from '@/ui/Rows';
import { bottomPadding, Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';

export default function ReceiptRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const order = useAccountStore((s) => s.orders.find((o) => o.id === id));
  return order ? <ReceiptScreen order={order} /> : <Redirect href="/orders" />;
}

function ReceiptScreen({ order }: { order: Order }) {
  const { symbol, side, shares } = order;
  const colors = useTheme();
  const insets = useSafeAreaInsets();
  const account = useAccount();
  const price = usePrice(symbol);
  // A waiting limit can fill while this screen is open, and the receipt changes with it.
  const filled = order.status === 'filled';

  const backToStock = useCallback(() => returnToStock(symbol), [symbol]);

  // The order is done, so going back must not lead to its ticket. Android has a button for that.
  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
        backToStock();
        return true;
      });
      return () => subscription.remove();
    }, [backToStock]),
  );
  // A browser's back button cannot be caught, so leave an empty ticket behind instead.
  useEffect(() => useSession.getState().startTicket(symbol, side), [symbol, side]);

  const next = () => {
    if (filled) {
      router.dismissTo('/portfolio');
    } else {
      useSession.setState({ orderTab: 'open' });
      router.dismissTo('/orders');
    }
  };

  return (
    <Screen>
      <ScrollView style={styles.fill} contentContainerStyle={[styles.content, { paddingTop: insets.top + 49 }]}>
        <ReceiptCandle order={order} />
        <Text size={34} weight={700} leading={1.15} tracking={-0.025} accessibilityRole="header">
          {filled ? `${side === 'buy' ? 'Bought' : 'Sold'} ${shares} ${symbol}` : 'Limit order placed'}
        </Text>
        <Text leading={1.45} color="muted" style={styles.note}>
          {filled
            ? `Filled at ${usd(order.fillCents ?? 0)} a share.`
            : `${side === 'buy' ? 'Buy' : 'Sell'} ${shares} ${symbol} when it reaches ${usd(order.limitCents ?? 0)}.`}
        </Text>
        <FactRows height={48} facts={filled ? filledFacts(order, account) : waitingFacts(order, account, price)} />
        <View style={{ borderTopWidth: 1, borderTopColor: colors.line }} />
      </ScrollView>
      <View style={[styles.bottom, { paddingBottom: bottomPadding(insets) }]}>
        <Button
          label={filled ? 'See my portfolio' : 'See open orders'}
          onPress={next}
          background="accent"
          color="onAccent"
        />
        <Button label={`Back to ${symbol}`} onPress={backToStock} weight={600} height={48} />
      </View>
    </Screen>
  );
}

function filledFacts(order: Order, account: Account): Fact[] {
  const total = usd(order.shares * (order.fillCents ?? 0));
  const held = sharesHeld(account, order.symbol);
  const gain = account.gainByOrder[order.id] ?? 0;
  const isBuy = order.side === 'buy';
  return [
    { label: isBuy ? 'Total cost' : 'Proceeds', value: total },
    isBuy
      ? { label: 'New avg cost', value: usd(averageCost(account.positions[order.symbol])) }
      : { label: 'Realized P&L', value: signedUsd(gain), color: tone(gain) },
    { label: 'You now own', value: `${held} ${held === 1 ? 'share' : 'shares'}` },
    { label: 'Cash', value: usd(account.cashCents) },
  ];
}

function waitingFacts(order: Order, account: Account, price: number): Fact[] {
  const limit = order.limitCents ?? 0;
  return [
    order.side === 'buy'
      ? { label: 'Reserved cash', value: usd(order.shares * limit) }
      : { label: 'Reserved shares', value: String(order.shares) },
    { label: 'Price now', value: usd(price) },
    { label: 'Distance', value: `${percent(limit / price - 1, 1)}%` },
    { label: 'Buying power', value: usd(account.buyingPowerCents) },
  ];
}

const GROW = { from: { transform: [{ scaleY: 0.1 }] }, to: { transform: [{ scaleY: 1 }] } };

/** A candle that grows into place: hollow for a buy, solid for a sell, with a tick or a clock inside. */
function ReceiptCandle({ order }: { order: Order }) {
  const colors = useTheme();
  const reducedMotion = useReducedMotion();
  const color = colors[sideTone(order.side)];
  const filled = order.status === 'filled';
  const solid = filled && order.side === 'sell';
  return (
    <Animated.View
      style={[
        styles.candle,
        !reducedMotion && {
          animationName: GROW,
          animationDuration: '500ms',
          animationTimingFunction: 'ease-out',
        },
      ]}
    >
      <Svg width={56} height={132} viewBox="0 0 56 132" fill="none" aria-hidden>
        <Path d="M28 2v24M28 100v30" stroke={color} strokeWidth={3} />
        <Path d="M8 26h40v74H8z" fill={solid ? color : 'none'} stroke={color} strokeWidth={3} />
        <Path
          d={filled ? 'M18 63l8 8 13-15' : 'M28 52v12l8 5'}
          stroke={solid ? colors.onDown : colors.text}
          strokeWidth={4}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { paddingHorizontal: GUTTER, paddingBottom: 12 },
  candle: { alignSelf: 'flex-start', marginBottom: 26, transformOrigin: 'bottom' },
  note: { marginTop: 6, marginBottom: 24 },
  bottom: { paddingHorizontal: GUTTER, gap: 10, paddingTop: 4 },
});
