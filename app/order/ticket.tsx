import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { plain, usd } from '@/domain/money';
import { pressKey, withShareOf, withType } from '@/domain/ticket';
import type { Side } from '@/domain/types';
import { checkTicket, type Ticket } from '@/domain/validation';
import { findStock } from '@/market/stocks';
import { useAccount } from '@/state/account';
import { priceNow, useOffline, useQuote } from '@/state/market';
import { useSession } from '@/state/session';
import { useFontScale } from '@/theme/fontScale';
import { GUTTER, tone } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Button, Pill, Touch } from '@/ui/Button';
import { useScreen } from '@/ui/DeviceFrame';
import { Keypad } from '@/ui/Keypad';
import { returnToStock } from '@/ui/navigate';
import { bottomPadding, NavHeader, Screen } from '@/ui/Screen';
import { SideSwitch, TextTabs } from '@/ui/Tabs';
import { Money, Text } from '@/ui/Text';

const TYPES = [
  { value: 'market', label: 'Market' },
  { value: 'limit', label: 'Limit' },
] as const;

const PARTS = [
  { label: '25%', fraction: 0.25 },
  { label: '50%', fraction: 0.5 },
  { label: '75%', fraction: 0.75 },
  { label: 'Max', fraction: 1 },
];

/** Screens shorter than this, without safe areas, get tighter spacing so the keypad still fits. */
const COMPACT_BELOW = 700;

export default function TicketRoute() {
  const params = useLocalSearchParams<{ symbol?: string; side?: Side }>();
  const symbol = findStock(params.symbol?.toUpperCase() ?? '')?.symbol;
  const side = params.side === 'sell' ? 'sell' : 'buy';
  const ticket = useSession((s) => s.ticket);
  const matches = ticket !== null && ticket.symbol === symbol;

  // A page refresh or a direct link arrives without a ticket, so start one.
  useEffect(() => {
    if (symbol && !matches) useSession.getState().startTicket(symbol, side);
  }, [symbol, side, matches]);

  if (!symbol) return <Redirect href="/markets" />;
  return matches ? <TicketScreen ticket={ticket} /> : <Screen>{null}</Screen>;
}

function TicketScreen({ ticket }: { ticket: Ticket }) {
  const { symbol, side, type } = ticket;
  const insets = useSafeAreaInsets();
  const { height } = useScreen();
  const compact = height - insets.top - insets.bottom < COMPACT_BELOW;
  const gap = compact ? 6 : 12;

  const quote = useQuote(symbol);
  const account = useAccount();
  const offline = useOffline();
  const edit = useSession((s) => s.editTicket);
  const check = checkTicket(ticket, account, quote.priceCents, offline);
  const isBuy = side === 'buy';

  return (
    <Screen>
      <NavHeader
        icon="close"
        label="Close"
        onPress={() => returnToStock(symbol)}
        title={`${isBuy ? 'Buy' : 'Sell'} ${symbol}`}
      >
        <Money size={14} fade color={quote.direction === 0 ? 'text' : tone(quote.direction)}>
          {usd(quote.priceCents)}
        </Money>
      </NavHeader>

      <ScrollView style={styles.form} contentContainerStyle={[styles.formContent, { gap, paddingTop: compact ? 4 : 8 }]}>
        <SideSwitch value={side} onChange={(next) => edit((t) => ({ ...t, side: next }))} />
        <View style={styles.spread}>
          <Text size={15} color="muted">
            Order type
          </Text>
          <TextTabs
            options={TYPES}
            value={type}
            onChange={(next) => edit((t) => withType(t, next, priceNow(symbol)))}
            style={styles.types}
          />
        </View>
        <View style={styles.fields}>
          <Field
            label="Shares"
            value={ticket.shares}
            focused={ticket.field === 'shares'}
            compact={compact}
            onPress={() => edit((t) => ({ ...t, field: 'shares', fresh: true }))}
          />
          {type === 'limit' ? (
            <Field
              label="Limit price"
              value={ticket.limit}
              focused={ticket.field === 'limit'}
              compact={compact}
              onPress={() => edit((t) => ({ ...t, field: 'limit', fresh: true }))}
            />
          ) : (
            <Field label="Market price" value={plain(quote.priceCents)} compact={compact} />
          )}
        </View>
        <View style={styles.parts}>
          {PARTS.map(({ label, fraction }) => (
            <Pill
              key={label}
              label={label}
              onPress={() => edit((t) => withShareOf(t, check.maxShares, fraction))}
              style={styles.part}
            />
          ))}
        </View>
        <View style={{ gap: compact ? 2 : 6 }}>
          <Line label={isBuy ? 'Estimated cost' : 'Estimated proceeds'} value={usd(check.totalCents)} strong />
          <Line
            label={isBuy ? 'Buying power' : 'Shares you can sell'}
            value={isBuy ? usd(account.buyingPowerCents) : String(check.sellable)}
          />
        </View>
      </ScrollView>

      <View style={[styles.bottom, { gap, paddingTop: gap, paddingBottom: bottomPadding(insets) }]}>
        <Text
          testID="ticket-message"
          accessibilityLiveRegion="polite"
          size={14}
          leading={19 / 14}
          color={check.error ? 'down' : 'muted'}
          style={styles.message}
        >
          {check.error || check.hint}
        </Text>
        <Keypad onPress={(key) => edit((t) => pressKey(t, key))} decimals={ticket.field === 'limit'} />
        <Button
          label="Review order"
          onPress={() => router.push('/order/review')}
          disabled={!check.ok}
          background="accent"
          color="onAccent"
          height={compact ? 48 : 54}
        />
      </View>
    </Screen>
  );
}

type FieldProps = {
  label: string;
  value: string;
  compact: boolean;
  focused?: boolean;
  /** Without this the field only shows a value. */
  onPress?: () => void;
};

function Field({ label, value, compact, focused = false, onPress }: FieldProps) {
  const colors = useTheme();
  const scale = useFontScale();
  const borderWidth = focused ? 2 : 1;
  return (
    <Touch
      onPress={onPress}
      disabled={!onPress}
      accessibilityLabel={`${label}, ${value || '0'}`}
      accessibilityState={{ selected: focused, disabled: !onPress }}
      style={[
        styles.field,
        {
          borderWidth,
          borderColor: focused ? colors.accentText : colors.line,
          minHeight: (compact ? 66 : 88) * scale,
          // The border grows inward, so focusing a field never moves its text.
          paddingVertical: (compact ? 8 : 12) - borderWidth,
          paddingHorizontal: 14 - borderWidth,
          backgroundColor: onPress ? colors.surface : 'transparent',
        },
      ]}
    >
      <Text size={14} color="muted" numberOfLines={1}>
        {label}
      </Text>
      <Money
        size={compact ? 26 : 30}
        weight={500}
        leading={1.1}
        tracking={-0.05}
        color={onPress && value ? 'text' : 'muted'}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {value || '0'}
      </Money>
    </Touch>
  );
}

function Line({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <View style={styles.spread}>
      <Text size={15} color="muted">
        {label}
      </Text>
      <Money size={15} weight={strong ? 600 : 400}>
        {value}
      </Money>
    </View>
  );
}

const styles = StyleSheet.create({
  form: { flexGrow: 0, flexShrink: 1 },
  formContent: { paddingHorizontal: GUTTER },
  spread: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  types: { marginRight: -12 },
  fields: { flexDirection: 'row', gap: 10 },
  field: { flex: 1, borderRadius: 14, justifyContent: 'space-between' },
  parts: { flexDirection: 'row', gap: 8 },
  part: { flex: 1 },
  message: { minHeight: 38 },
  bottom: { flexGrow: 1, flexShrink: 0, paddingHorizontal: GUTTER },
});
