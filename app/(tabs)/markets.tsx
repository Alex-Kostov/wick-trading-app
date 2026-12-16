import { memo, useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { Sparkline } from '@/chart';
import { percent, plain, signedPercent } from '@/domain/money';
import { timeLabel } from '@/market/clock';
import type { Quote } from '@/market/engine';
import { findStock, type MockStock, STOCKS } from '@/market/stocks';
import { useAccountStore } from '@/state/account';
import { useMarket, useQuote, useStockSeries } from '@/state/market';
import { TEXT_FONT } from '@/theme/fonts';
import { textMultiplier, useFontScale } from '@/theme/fontScale';
import { GUTTER, MAX_FONT_SCALE, tone } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Touch } from '@/ui/Button';
import { Icon } from '@/ui/Icon';
import { openStock } from '@/ui/navigate';
import { Screen, TabHeader } from '@/ui/Screen';
import { Skeleton } from '@/ui/Skeleton';
import { TextTabs } from '@/ui/Tabs';
import { Money, Text } from '@/ui/Text';

const FILTERS = [
  { value: 'watchlist', label: 'Watchlist' },
  { value: 'all', label: 'All' },
  { value: 'gainers', label: 'Gainers' },
  { value: 'losers', label: 'Losers' },
] as const;
type Filter = (typeof FILTERS)[number]['value'];

const PRICE_WIDTH = 104;
const ROW_HEIGHT = 72;

const changeOf = (stock: MockStock, quote: Quote) => quote.priceCents / stock.prevCloseCents - 1;

function listStocks(filter: Filter, query: string, quotes: Record<string, Quote>, watchlist: readonly string[]): string[] {
  const change = (stock: MockStock) => changeOf(stock, quotes[stock.symbol]!);
  const text = query.trim().toLowerCase();
  const matches = (): readonly MockStock[] => {
    if (text) return STOCKS.filter((s) => `${s.symbol} ${s.name}`.toLowerCase().includes(text));
    switch (filter) {
      case 'watchlist':
        return STOCKS.filter((s) => watchlist.includes(s.symbol));
      case 'gainers':
        return STOCKS.filter((s) => change(s) >= 0).sort((a, b) => change(b) - change(a));
      case 'losers':
        return STOCKS.filter((s) => change(s) < 0).sort((a, b) => change(a) - change(b));
      default:
        return STOCKS;
    }
  };
  return matches().map((s) => s.symbol);
}

export default function MarketsScreen() {
  const colors = useTheme();
  const scale = useFontScale();
  const [filter, setFilter] = useState<Filter>('watchlist');
  const [query, setQuery] = useState('');
  const watchlist = useAccountStore((s) => s.watchlist);
  const loading = useMarket((s) => s.status === 'loading');
  // Selecting the order as text means the list itself redraws only when a stock changes place.
  const order = useMarket((s) => listStocks(filter, query, s.quotes, watchlist).join(' '));
  const symbols = order ? order.split(' ') : [];

  return (
    <Screen>
      <TabHeader title="Markets" />
      <View style={styles.controls}>
        <MarketStatus />
        <View style={[styles.search, { backgroundColor: colors.surface, borderColor: colors.line }]}>
          <Icon name="search" color={colors.muted} size={18} stroke={2} />
          <TextInput
            accessibilityLabel="Search stocks"
            placeholder="Search name or ticker"
            placeholderTextColor={colors.muted}
            value={query}
            onChangeText={setQuery}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
            maxFontSizeMultiplier={MAX_FONT_SCALE}
            style={[styles.input, { color: colors.text, fontSize: 16 * textMultiplier(scale) }]}
          />
        </View>
        <TextTabs
          options={FILTERS}
          value={query.trim() ? null : filter}
          onChange={(next) => {
            setFilter(next);
            setQuery('');
          }}
          style={styles.filters}
        />
      </View>
      <ScrollView
        style={[styles.list, { borderTopColor: colors.line }]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        {loading
          ? SKELETON_WIDTHS.map((width) => <SkeletonRow key={width} width={width} />)
          : symbols.map((symbol) => <StockRow key={symbol} symbol={symbol} />)}
        {!loading && symbols.length === 0 && (
          <Text size={15} color="muted" style={styles.empty}>
            {query.trim() || filter !== 'watchlist'
              ? 'No stocks match that. Try a ticker like NVLT.'
              : 'Your watchlist is empty. Open a stock and tap the star to add it.'}
          </Text>
        )}
      </ScrollView>
    </Screen>
  );
}

function MarketStatus() {
  const colors = useTheme();
  const status = useMarket((s) => s.status);
  const time = useMarket((s) => timeLabel(s.now));
  const [dot, text] = {
    loading: [colors.muted, 'Getting prices'],
    offline: [colors.accentText, `You're offline. Prices are from ${time}.`],
    open: [colors.up, 'Practice market is open'],
  }[status] as [string, string];
  return (
    <View style={styles.status} accessibilityLiveRegion="polite">
      <View style={[styles.dot, { backgroundColor: dot }]} />
      <Text size={14} color="muted" style={styles.shrink}>
        {text}
      </Text>
    </View>
  );
}

/** Subscribes to one symbol, so a tick elsewhere leaves it alone. */
const StockRow = memo(function StockRow({ symbol }: { symbol: string }) {
  const colors = useTheme();
  const scale = useFontScale();
  const stock = findStock(symbol)!;
  const quote = useQuote(symbol);
  const series = useStockSeries(symbol)['1D'];
  const change = changeOf(stock, quote);
  return (
    <Touch
      testID={`row-${symbol}`}
      onPress={() => openStock(symbol)}
      accessibilityLabel={`${symbol}, ${stock.name}, $${plain(quote.priceCents)}, ${change < 0 ? 'down' : 'up'} ${percent(change)}% today`}
      style={[styles.row, { minHeight: ROW_HEIGHT * scale, borderBottomColor: colors.line }]}
    >
      <View style={styles.name}>
        <Text weight={700}>{symbol}</Text>
        <Text size={13} color="muted" numberOfLines={scale > 1 ? 2 : 1}>
          {stock.name}
        </Text>
      </View>
      <Sparkline series={series} prevClose={stock.prevCloseCents} color={tone(change)} />
      <View style={[styles.price, { width: PRICE_WIDTH }]}>
        <Money weight={500} fade color={quote.direction === 0 ? 'text' : tone(quote.direction)}>
          {plain(quote.priceCents)}
        </Money>
        <Money size={13} color={tone(change)}>
          {signedPercent(change)}
        </Money>
      </View>
    </Touch>
  );
});

const SKELETON_WIDTHS = [92, 78, 70, 112, 84, 88, 104];

function SkeletonRow({ width }: { width: number }) {
  const colors = useTheme();
  return (
    <View aria-hidden style={[styles.row, { minHeight: ROW_HEIGHT, borderBottomColor: colors.line }]}>
      <View style={[styles.name, styles.skeleton]}>
        <Skeleton width={56} height={14} />
        <Skeleton width={width} height={12} />
      </View>
      <Skeleton width={72} height={24} />
      <View style={[styles.price, styles.skeleton, { width: PRICE_WIDTH }]}>
        <Skeleton width={64} height={14} />
        <Skeleton width={52} height={12} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  controls: { gap: 10, paddingHorizontal: GUTTER, paddingBottom: 6 },
  status: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  shrink: { flexShrink: 1 },
  search: { minHeight: 46, borderRadius: 12, borderWidth: 1, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 10 },
  input: { flex: 1, minWidth: 0, minHeight: 44, paddingVertical: 0, fontFamily: TEXT_FONT[400] },
  filters: { marginHorizontal: -12 },
  list: { flex: 1, borderTopWidth: 1 },
  empty: { paddingVertical: 32, paddingHorizontal: GUTTER },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: GUTTER, borderBottomWidth: 1 },
  name: { flex: 1, gap: 3, minWidth: 0 },
  price: { alignItems: 'flex-end', gap: 3 },
  skeleton: { gap: 8 },
});
