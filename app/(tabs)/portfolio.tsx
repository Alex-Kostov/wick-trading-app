import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { EquityChart } from '@/chart';
import { averageCost, dayGains, type Position, valueAccount } from '@/domain/account';
import { plain, signedPercent, signedUsd, usd } from '@/domain/money';
import { pricesOf } from '@/market/engine';
import { equityHistory, type Range, RANGE_LABELS, RANGES, startValue } from '@/market/equity';
import { PREV_CLOSES } from '@/market/stocks';
import { useAccount, useAccountStore } from '@/state/account';
import { useMarket, useToday } from '@/state/market';
import { useFontScale } from '@/theme/fontScale';
import { GUTTER, tone } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Button, Touch } from '@/ui/Button';
import { useScreen } from '@/ui/DeviceFrame';
import { openStock } from '@/ui/navigate';
import { FactRows } from '@/ui/Rows';
import { Screen, TabHeader } from '@/ui/Screen';
import { TextTabs } from '@/ui/Tabs';
import { Money, Text } from '@/ui/Text';

const RANGE_OPTIONS = RANGES.map((value) => ({ value, label: value }));

/** Numbers the header and chart need, worked out again on each tick. */
function useOverview(range: Range) {
  const account = useAccount();
  const orders = useAccountStore((s) => s.orders);
  const prices = pricesOf(useMarket((s) => s.quotes));
  const value = valueAccount(account, prices);
  const now = useMarket((s) => s.realTime);
  const gains = dayGains(orders, prices, PREV_CLOSES, useToday());
  const dayGain = Object.values(gains).reduce((sum, gain) => sum + gain, 0);
  const fills = orders.filter((o) => o.status === 'filled').map((o) => o.filledAt ?? o.createdAt);
  const firstFill = fills.length > 0 ? Math.min(...fills) : undefined;
  const start = startValue(range, value.valueCents, dayGain, firstFill, now);
  return { account, prices, value, start, traded: fills.length > 0 };
}

export default function PortfolioScreen() {
  const { width } = useScreen();
  const [range, setRange] = useState<Range>('All');
  const { account, prices, value, start, traded } = useOverview(range);

  const change = value.valueCents - start;
  const positions = Object.values(account.positions)
    .map((position) => {
      const worth = position.shares * (prices[position.symbol] ?? 0);
      return { position, worth, gain: worth - position.costCents };
    })
    .sort((a, b) => b.worth - a.worth);
  const largestGain = Math.max(1, ...positions.map((p) => Math.abs(p.gain)));

  return (
    <Screen>
      <TabHeader title="Portfolio" />
      <ScrollView style={styles.fill}>
        <View style={styles.summary}>
          <Money size={38} weight={500} leading={1.15} tracking={-0.05} testID="portfolio-value">
            {usd(value.valueCents)}
          </Money>
          {traded ? (
            <Money size={15} color={tone(change)}>
              {`${signedUsd(change)} (${signedPercent(change / start)}) `}
              <Text size={15} color="muted">
                {RANGE_LABELS[range]}
              </Text>
            </Money>
          ) : (
            <Text size={15} color="muted">
              Practice balance
            </Text>
          )}
        </View>
        {traded ? (
          <>
            <View style={styles.chart}>
              <EquityChart values={equityHistory(range, start, value.valueCents)} color={tone(change)} width={width} />
            </View>
            <TextTabs even options={RANGE_OPTIONS} value={range} onChange={setRange} style={styles.ranges} />
            <Gains total={value.totalGainCents} unrealized={value.unrealizedCents} realized={account.realizedCents} />
            {positions.map((p) => (
              <PositionRow key={p.position.symbol} {...p} largestGain={largestGain} />
            ))}
            <View style={styles.cash}>
              <Text weight={700}>Cash</Text>
              <Money size={15} weight={500} testID="cash">
                {usd(account.cashCents)}
              </Money>
            </View>
          </>
        ) : (
          <NoStocks />
        )}
      </ScrollView>
    </Screen>
  );
}

/** Width of an amount such as "+$12,345.67" at normal text size. */
const AMOUNT_WIDTH = 96;

/** Three columns, or three rows when large text would not fit side by side. */
function Gains({ total, unrealized, realized }: { total: number; unrealized: number; realized: number }) {
  const colors = useTheme();
  const { width } = useScreen();
  const scale = useFontScale();
  const facts = [
    { label: 'Total P&L', value: signedUsd(total), color: tone(total) },
    { label: 'Unrealized', value: signedUsd(unrealized), color: tone(unrealized) },
    { label: 'Realized', value: signedUsd(realized), color: tone(realized) },
  ];
  if (width / 3 - GUTTER < AMOUNT_WIDTH * scale) {
    return (
      <View style={[styles.gainRows, { borderBottomColor: colors.line }]}>
        <FactRows facts={facts} height={40} />
      </View>
    );
  }
  return (
    <View style={[styles.gains, { borderColor: colors.line }]}>
      {facts.map(({ label, value, color }) => (
        <View key={label} style={styles.gain} accessible>
          <Text size={13} color="muted">
            {label}
          </Text>
          <Money size={15} weight={500} color={color}>
            {value}
          </Money>
        </View>
      ))}
    </View>
  );
}

const HALF_BAR = 30;
const COLUMN_GAP = 12;
/** Widths of "40 at 156.55" and of "+$1,106.00 +17.7%" at normal text size. */
const HOLDING_WIDTH = 78;
const WORTH_WIDTH = 140;

type PositionRowProps = { position: Position; worth: number; gain: number; largestGain: number };

function PositionRow({ position, worth, gain, largestGain }: PositionRowProps) {
  const colors = useTheme();
  const scale = useFontScale();
  const { width } = useScreen();
  const { symbol, shares, costCents } = position;
  const bar = Math.max(1.5, (Math.abs(gain) / largestGain) * (HALF_BAR - 1));
  const percentGain = signedPercent(gain / costCents, 1);
  // The bar only repeats the numbers as a picture, so it gives way to large text.
  const room = width - 2 * GUTTER - 2 * COLUMN_GAP - 2 * HALF_BAR - WORTH_WIDTH * scale;
  const showBar = room >= HOLDING_WIDTH * scale;
  return (
    <Touch
      testID={`position-${symbol}`}
      onPress={() => openStock(symbol)}
      accessibilityLabel={`${symbol}, ${shares} shares at ${usd(averageCost(position))}, worth ${usd(worth)}, ${signedUsd(gain)}, ${percentGain}`}
      style={[styles.position, { minHeight: 65 * scale, borderBottomColor: colors.line }]}
    >
      <View style={styles.name}>
        <Text weight={700}>{symbol}</Text>
        <Text size={13} color="muted" numberOfLines={1}>
          {`${shares} at ${plain(averageCost(position))}`}
        </Text>
      </View>
      {showBar && (
        <View style={styles.bar}>
          <View style={[styles.barAxis, { backgroundColor: colors.muted }]} />
          <View
            style={[
              styles.barFill,
              { width: bar, left: gain >= 0 ? HALF_BAR : HALF_BAR - bar, backgroundColor: colors[tone(gain)] },
            ]}
          />
        </View>
      )}
      <View style={[styles.worth, { minWidth: WORTH_WIDTH * scale }]}>
        <Money size={15} weight={500}>
          {usd(worth)}
        </Money>
        <Money size={13} color={tone(gain)} numberOfLines={1}>
          {`${signedUsd(gain)} ${percentGain}`}
        </Money>
      </View>
    </Touch>
  );
}

function NoStocks() {
  const colors = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.line }]}>
      <Svg width={72} height={84} viewBox="0 0 72 84" fill="none" aria-hidden>
        <Path d="M14 22v12M14 64v12M36 8v12M36 50v14M58 14v10M58 46v16" stroke={colors.muted} strokeWidth={2} />
        <Path
          d="M7 34h14v30H7zM29 20h14v30H29zM51 24h14v22H51z"
          stroke={colors.muted}
          strokeWidth={2}
          strokeDasharray="3 4"
        />
      </Svg>
      <Text size={22} weight={700} leading={1.25} tracking={-0.01} accessibilityRole="header" style={styles.cardTitle}>
        No stocks yet
      </Text>
      <Text size={15} leading={1.45} color="muted">
        Your practice balance is ready. Buy your first shares and your profit and loss shows up here.
      </Text>
      <Button
        label="Browse markets"
        onPress={() => router.navigate('/markets')}
        background="accent"
        color="onAccent"
        height={52}
        style={styles.cardButton}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  summary: { paddingHorizontal: GUTTER, gap: 4 },
  chart: { marginTop: 8 },
  ranges: { paddingHorizontal: GUTTER },
  gains: { flexDirection: 'row', marginTop: 1, borderTopWidth: 1, borderBottomWidth: 1 },
  gain: { flex: 1, gap: 3, paddingVertical: 11, paddingLeft: GUTTER },
  gainRows: { marginTop: 1, paddingHorizontal: GUTTER, borderBottomWidth: 1 },
  position: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: COLUMN_GAP,
    paddingHorizontal: GUTTER,
    borderBottomWidth: 1,
  },
  name: { flex: 1, gap: 3, minWidth: 0 },
  bar: { width: 2 * HALF_BAR, height: 20 },
  barAxis: { position: 'absolute', left: HALF_BAR - 0.5, width: 1, height: 20, opacity: 0.6 },
  barFill: { position: 'absolute', top: 4, height: 12 },
  worth: { alignItems: 'flex-end', gap: 3 },
  cash: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 52,
    paddingHorizontal: GUTTER,
  },
  card: {
    marginTop: 56,
    marginHorizontal: GUTTER,
    marginBottom: GUTTER,
    paddingTop: 28,
    paddingHorizontal: 24,
    paddingBottom: 24,
    borderRadius: 20,
    borderWidth: 1,
    gap: 14,
  },
  cardTitle: { marginTop: 4 },
  cardButton: { marginTop: 6 },
});
