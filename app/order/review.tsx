import { Redirect, router } from 'expo-router';
import { useRef } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { type Account, averageCost, costOf } from '@/domain/account';
import { signedUsd, usd } from '@/domain/money';
import { checkTicket, type Ticket, type TicketCheck } from '@/domain/validation';
import { accountOf, useAccount, useAccountStore } from '@/state/account';
import { priceNow, useMarket, useOffline, usePrice } from '@/state/market';
import { useSession } from '@/state/session';
import { GUTTER, onSideTone, sideTone, tone } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Button } from '@/ui/Button';
import { notifyFill } from '@/ui/haptics';
import { returnToTicket } from '@/ui/navigate';
import { type Fact, FactRows } from '@/ui/Rows';
import { bottomPadding, NavHeader, Screen } from '@/ui/Screen';
import { Money, Text } from '@/ui/Text';

export default function ReviewRoute() {
  const ticket = useSession((s) => s.ticket);
  return ticket ? <ReviewScreen ticket={ticket} /> : <Redirect href="/markets" />;
}

function ReviewScreen({ ticket }: { ticket: Ticket }) {
  const { symbol, side, type } = ticket;
  const colors = useTheme();
  const insets = useSafeAreaInsets();
  const account = useAccount();
  const price = usePrice(symbol);
  const check = checkTicket(ticket, account, price, useOffline());
  const isBuy = side === 'buy';
  const waits = type === 'limit' && !check.fillsNow;
  const placed = useRef(false);

  const backToTicket = () => returnToTicket(symbol, side);

  const confirm = () => {
    if (placed.current) return;
    // The price may have moved since this screen was drawn, so check once more at this exact moment.
    const now = priceNow(symbol);
    const { orders, place } = useAccountStore.getState();
    const latest = checkTicket(ticket, accountOf(orders), now, useMarket.getState().status === 'offline');
    if (!latest.ok) {
      backToTicket();
      return;
    }
    placed.current = true;
    const limitCents = type === 'limit' ? latest.atCents : undefined;
    const order = place({ symbol, side, type, shares: latest.shares, limitCents }, now);
    if (order.status === 'filled') notifyFill();
    router.replace({ pathname: '/order/receipt', params: { id: order.id } });
  };

  return (
    <Screen>
      <NavHeader icon="back" label="Back to edit" onPress={backToTicket} title="Review order" />
      <ScrollView style={styles.fill} contentContainerStyle={styles.content}>
        <Text size={34} weight={700} leading={1.15} tracking={-0.025} accessibilityRole="header">
          <Text size={34} weight={700} leading={1.15} tracking={-0.025} color={sideTone(side)}>
            {isBuy ? 'Buy' : 'Sell'}
          </Text>
          {` ${check.shares} ${symbol}`}
        </Text>
        <Text size={15} leading={1.45} color={check.error ? 'down' : 'muted'} style={styles.note}>
          {check.error || check.hint}
        </Text>
        <FactRows height={46} facts={orderFacts(ticket, check, account)} />
        <View style={[styles.after, { backgroundColor: colors.surface, borderColor: colors.line }]}>
          <Text size={15} weight={700} accessibilityRole="header">
            Your position after this order
          </Text>
          {afterOrder(ticket, check, account, price).map((row) => (
            <View
              key={row.label}
              style={styles.afterRow}
              accessible
              accessibilityLabel={`${row.label}, from ${row.from} to ${row.to}`}
            >
              <Text size={15} color="muted" style={styles.fill}>
                {row.label}
              </Text>
              <Money size={15} color="muted">
                {row.from}
              </Money>
              <Svg width={18} height={12} viewBox="0 0 18 12" fill="none" aria-hidden>
                <Path
                  d="M1 6h15M11 1.5l5 4.5-5 4.5"
                  stroke={colors.muted}
                  strokeWidth={1.6}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </Svg>
              <Money size={15} weight={600}>
                {row.to}
              </Money>
            </View>
          ))}
        </View>
      </ScrollView>
      <View style={[styles.bottom, { paddingBottom: bottomPadding(insets) }]}>
        <Button
          label={waits ? 'Place limit order' : `Confirm ${side}`}
          onPress={confirm}
          background={sideTone(side)}
          color={onSideTone(side)}
          height={56}
        />
      </View>
    </Screen>
  );
}

function orderFacts({ symbol, side, type }: Ticket, check: TicketCheck, account: Account): Fact[] {
  const isLimit = type === 'limit';
  const isBuy = side === 'buy';
  const gain = check.totalCents - costOf(account.positions[symbol], check.shares);
  return [
    { label: 'Order type', value: isLimit ? 'Limit' : 'Market' },
    { label: isLimit ? 'Limit price' : 'Price now', value: usd(check.atCents) },
    { label: 'Commission', value: '$0.00' },
    { label: isBuy ? 'Estimated cost' : 'Estimated proceeds', value: usd(check.totalCents) },
    isBuy
      ? { label: 'Buying power left', value: usd(account.buyingPowerCents - check.totalCents) }
      : { label: 'Estimated P&L', value: signedUsd(gain), color: tone(gain) },
  ];
}

function afterOrder({ symbol, side }: Ticket, check: TicketCheck, account: Account, price: number) {
  const position = account.positions[symbol];
  const held = position?.shares ?? 0;
  const shares = side === 'buy' ? held + check.shares : held - check.shares;
  return [
    { label: 'Shares', from: String(held), to: String(shares) },
    side === 'buy'
      ? {
          label: 'Avg cost',
          from: position ? usd(averageCost(position)) : 'None',
          to: usd(((position?.costCents ?? 0) + check.totalCents) / (shares || 1)),
        }
      : { label: 'Value', from: usd(held * price), to: usd(shares * price) },
  ];
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { paddingTop: 28, paddingHorizontal: GUTTER, paddingBottom: 12 },
  note: { marginTop: 6, marginBottom: 22 },
  after: { marginTop: 14, padding: 16, borderRadius: 16, borderWidth: 1, gap: 12 },
  afterRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  bottom: { paddingHorizontal: GUTTER, paddingTop: 4 },
});
