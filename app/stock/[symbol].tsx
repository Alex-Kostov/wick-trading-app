import { Redirect, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { type ReactNode, useCallback, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useAnimatedReaction } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { CandleChart } from '@/chart';
import { marksFor } from '@/chart/tags';
import { type CrosshairState, useCrosshair } from '@/chart/useCrosshair';
import { averageCost, dayGains, type Position, sellableShares } from '@/domain/account';
import { plain, signedPercent, signedUsd, usd } from '@/domain/money';
import { candleLabel, FRAMES, type Series } from '@/market/series';
import { findStock, type MockStock, PREV_CLOSES, type Timeframe, TIMEFRAMES } from '@/market/stocks';
import { useAccount, useAccountStore } from '@/state/account';
import { useOffline, useQuote, useStockSeries, useToday } from '@/state/market';
import { useSession } from '@/state/session';
import { GUTTER, tone } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Button, IconButton, Touch, TOUCH } from '@/ui/Button';
import { useScreen } from '@/ui/DeviceFrame';
import { Icon } from '@/ui/Icon';
import { leaveStock, openTicket } from '@/ui/navigate';
import { type Fact, FactGrid } from '@/ui/Rows';
import { bottomPadding, NavHeader, Screen } from '@/ui/Screen';
import { TextTabs } from '@/ui/Tabs';
import { Money, Text } from '@/ui/Text';

const TIMEFRAME_OPTIONS = TIMEFRAMES.map((value) => ({ value, label: value }));

export default function StockRoute() {
  const { symbol } = useLocalSearchParams<{ symbol: string }>();
  const stock = findStock(symbol.toUpperCase());
  return stock ? <StockScreen key={stock.symbol} stock={stock} /> : <Redirect href="/markets" />;
}

function StockScreen({ stock }: { stock: MockStock }) {
  const { symbol } = stock;
  const colors = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useScreen();
  const { priceCents: price, direction } = useQuote(symbol);
  const allSeries = useStockSeries(symbol);
  const timeframe = useSession((s) => s.timeframe);
  const mode = useSession((s) => s.chartMode);
  const orders = useAccountStore((s) => s.orders);
  const watched = useAccountStore((s) => s.watchlist.includes(symbol));
  const toggleWatch = useAccountStore((s) => s.toggleWatch);
  const account = useAccount();
  const dayStart = useToday();
  const offline = useOffline();
  const cross = useCrosshair();

  useFocusEffect(useCallback(() => useSession.getState().openStock(symbol), [symbol]));

  const series = allSeries[timeframe];
  const start = timeframe === '1D' ? stock.prevCloseCents : (series.done[0] ?? series.last).o;
  const change = price - start;
  const changeText = `${signedUsd(change)} (${signedPercent(change / start)})`;
  const position = account.positions[symbol];
  const today = allSeries['1M'].last;
  const canSell = !offline && sellableShares(account, symbol) > 0;

  return (
    <Screen>
      <Stack.Screen options={{ title: `${symbol} ${stock.name}` }} />
      <NavHeader
        icon="back"
        label="Back"
        onPress={leaveStock}
        title={symbol}
        action={
          <IconButton
            icon="star"
            label={watched ? 'Remove from watchlist' : 'Add to watchlist'}
            onPress={() => toggleWatch(symbol)}
            color="accentText"
            filled={watched}
          />
        }
      >
        <Text size={13} color="muted">
          {stock.name}
        </Text>
      </NavHeader>

      <ScrollView style={styles.fill}>
        <View style={styles.price}>
          <Money
            size={38}
            weight={500}
            leading={1.15}
            tracking={-0.05}
            fade
            color={direction === 0 ? 'text' : tone(direction)}
            testID="stock-price"
          >
            {usd(price)}
          </Money>
          <Money size={15} color={tone(change)}>
            {`${changeText} `}
            <Text size={15} color="muted">
              {FRAMES[timeframe].label}
            </Text>
          </Money>
        </View>

        <CandleValues series={series} timeframe={timeframe} cross={cross} />
        <View style={[styles.chart, { borderTopColor: colors.line }]}>
          <CandleChart
            series={series}
            timeframe={timeframe}
            price={price}
            marks={marksFor(symbol, position, orders)}
            mode={mode}
            trend={tone(change)}
            width={width}
            cross={cross}
            label={`${symbol} price chart, ${FRAMES[timeframe].label}, last price ${usd(price)}, ${changeText}`}
          />
        </View>
        <View style={[styles.timeframes, { borderBottomColor: colors.line }]}>
          <TextTabs
            even
            options={TIMEFRAME_OPTIONS}
            value={timeframe}
            onChange={(next) => {
              cross.index.set(-1);
              useSession.setState({ timeframe: next });
            }}
            style={styles.fill}
          />
          <Touch
            accessibilityLabel={mode === 'candles' ? 'Show line' : 'Show candles'}
            onPress={() => useSession.setState({ chartMode: mode === 'candles' ? 'line' : 'candles' })}
            style={styles.mode}
          >
            <View style={[styles.modeIcon, { backgroundColor: colors.raised }]}>
              <Icon name={mode === 'candles' ? 'line' : 'candles'} color={colors.text} size={20} />
            </View>
          </Touch>
        </View>

        <View style={styles.details}>
          {position && (
            <Section title="Your position">
              <FactGrid
                facts={positionFacts(
                  position,
                  price,
                  dayGains(orders, { [symbol]: price }, PREV_CLOSES, dayStart)[symbol] ?? 0,
                )}
              />
            </Section>
          )}
          <Section title="Today">
            <FactGrid
              facts={[
                { label: 'Open', value: usd(today.o) },
                { label: 'High', value: usd(today.h) },
                { label: 'Low', value: usd(today.l) },
                { label: 'Prev close', value: usd(stock.prevCloseCents) },
                { label: 'Volume', value: stock.volume },
              ]}
            />
          </Section>
        </View>
      </ScrollView>

      <View
        style={[
          styles.actions,
          { backgroundColor: colors.surface, borderTopColor: colors.line, paddingBottom: bottomPadding(insets) },
        ]}
      >
        <Button
          label="Sell"
          onPress={() => openTicket(symbol, 'sell')}
          disabled={!canSell}
          background="down"
          color="onDown"
          height={52}
          style={styles.fill}
        />
        <Button
          label="Buy"
          onPress={() => openTicket(symbol, 'buy')}
          disabled={offline}
          background="up"
          color="onUp"
          height={52}
          style={styles.fill}
        />
      </View>
    </Screen>
  );
}

function positionFacts(position: Position, price: number, dayGain: number): Fact[] {
  const worth = position.shares * price;
  const gain = worth - position.costCents;
  return [
    { label: 'Unrealized P&L', value: signedUsd(gain), color: tone(gain) },
    { label: 'Return', value: signedPercent(gain / position.costCents), color: tone(gain) },
    { label: 'Today', value: signedUsd(dayGain), color: tone(dayGain) },
    { label: 'Shares', value: String(position.shares) },
    { label: 'Avg cost', value: usd(averageCost(position)) },
    { label: 'Value', value: usd(worth) },
  ];
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text weight={700} accessibilityRole="header">
        {title}
      </Text>
      {children}
    </View>
  );
}

type CandleValuesProps = { series: Series; timeframe: Timeframe; cross: CrosshairState };

/** Open, high, low and close of the candle under the crosshair, or of the latest one. */
function CandleValues({ series, timeframe, cross }: CandleValuesProps) {
  const [selected, setSelected] = useState(-1);
  useAnimatedReaction(
    () => cross.index.get(),
    (index, previous) => {
      if (index !== previous) scheduleOnRN(setSelected, index);
    },
  );
  const candle = selected < 0 ? series.last : (series.done[selected] ?? series.last);
  const values = [
    { label: 'O', price: candle.o },
    { label: 'H', price: candle.h },
    { label: 'L', price: candle.l },
    { label: 'C', price: candle.c, color: tone(candle.c - candle.o) },
  ];
  return (
    <View style={styles.values} testID="candle-values">
      <Text size={13} color={selected < 0 ? 'muted' : 'accentText'}>
        {selected < 0 ? 'Latest' : candleLabel(timeframe, candle.t)}
      </Text>
      {values.map(({ label, price, color }) => (
        <Money key={label} size={12} color="muted">
          {`${label} `}
          <Money size={12} color={color}>
            {plain(price)}
          </Money>
        </Money>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  price: { gap: 2, paddingVertical: 8, paddingHorizontal: GUTTER },
  values: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    columnGap: 8,
    minHeight: 22,
    paddingHorizontal: GUTTER,
  },
  chart: { borderTopWidth: 1, marginBottom: -1 },
  timeframes: { flexDirection: 'row', paddingLeft: GUTTER, paddingRight: 12, borderBottomWidth: 1 },
  mode: { width: 64, minHeight: TOUCH, alignItems: 'center', justifyContent: 'center' },
  modeIcon: { width: 44, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  details: { paddingTop: 12, paddingHorizontal: GUTTER, paddingBottom: 18, gap: 16 },
  section: { gap: 8 },
  actions: { flexDirection: 'row', gap: 12, paddingTop: 12, paddingHorizontal: GUTTER, borderTopWidth: 1 },
});
