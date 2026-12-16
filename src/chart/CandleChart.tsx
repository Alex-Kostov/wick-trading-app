import { Canvas, DashPathEffect, Path } from '@shopify/react-native-skia';
import { memo, type ReactNode, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import { plain } from '@/domain/money';
import { candleLabel, candlesOf, FRAMES, type Series } from '@/market/series';
import type { Timeframe } from '@/market/stocks';
import type { ChartMode } from '@/state/session';
import { useFontScale } from '@/theme/fontScale';
import type { ColorName } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Money, Text } from '@/ui/Text';

import { Crosshair } from './Crosshair';
import { candlePaths, type CandlePaths, closingLine, horizontals } from './paths';
import { CHART_HEIGHT, extentOf, gridPrices, makeScale, xOf, yOf } from './scales';
import { layoutTags, type Mark, placeMarks } from './tags';
import { useChartGestures } from './useChartGestures';
import type { CrosshairState } from './useCrosshair';

export type CandleChartProps = {
  series: Series;
  timeframe: Timeframe;
  price: number;
  marks: readonly Mark[];
  mode: ChartMode;
  /** Color of the line, by how the range has done. */
  trend: ColorName;
  width: number;
  cross: CrosshairState;
  /** Read out by screen readers in place of the picture. */
  label: string;
};

const TIME_TOP = 262;
/** Labels closer than this to another one would touch it. */
const LABEL_GAP = 17;
const LAST_PRICE_GAP = 21;

const CandleLayer = memo(function CandleLayer({ paths, bodies }: { paths: CandlePaths; bodies: boolean }) {
  const colors = useTheme();
  return (
    <>
      <Path path={paths.volumeUp} color={colors.up} opacity={0.28} />
      <Path path={paths.volumeDown} color={colors.down} opacity={0.28} />
      {bodies && (
        <>
          <Path path={paths.wickUp} color={colors.up} style="stroke" strokeWidth={1.2} />
          <Path path={paths.wickDown} color={colors.down} style="stroke" strokeWidth={1.2} />
          <Path path={paths.bodyUp} color={colors.bg} />
          <Path path={paths.bodyUp} color={colors.up} style="stroke" strokeWidth={1.2} />
          <Path path={paths.bodyDown} color={colors.down} />
          <Path path={paths.bodyDown} color={colors.down} style="stroke" strokeWidth={1.2} />
        </>
      )}
    </>
  );
});

/** Hides a label while the crosshair's own label is on top of it. */
function YieldToCrosshair({ y, gap, cross, children }: { y: number; gap: number; cross: CrosshairState; children: ReactNode }) {
  const style = useAnimatedStyle(() => ({
    opacity: cross.index.get() >= 0 && Math.abs(cross.y.get() - y) < gap ? 0 : 1,
  }));
  return <Animated.View style={[StyleSheet.absoluteFill, style]}>{children}</Animated.View>;
}

export function CandleChart({ series, timeframe, price, marks, mode, trend, width, cross, label }: CandleChartProps) {
  const colors = useTheme();
  const fontScale = useFontScale();
  const { slots, labelAt } = FRAMES[timeframe];
  const { done, last } = series;
  const count = done.length + 1;

  const finished = useMemo(() => extentOf(done), [done]);
  const low = Math.min(finished.low, last.l);
  const high = Math.max(finished.high, last.h);
  const maxVolume = Math.max(finished.maxVolume, last.v);
  const placed = placeMarks(marks, { low, high });
  const tagsAbove = placed.above.length > 0;
  const tagsBelow = placed.below.length > 0;

  // Keeps its identity until a number in it changes, so on most ticks only the last candle is rebuilt.
  const scale = useMemo(
    () => makeScale({ low, high, maxVolume, width, slots, tagsAbove, tagsBelow, fontScale }),
    [low, high, maxVolume, width, slots, tagsAbove, tagsBelow, fontScale],
  );
  const finishedPaths = useMemo(() => candlePaths(done, scale), [done, scale]);
  const lastPaths = useMemo(() => candlePaths([last], scale, count - 1), [last, scale, count]);
  const grid = useMemo(() => gridPrices(scale).map((value) => ({ value, y: yOf(scale, value) })), [scale]);

  const candles = candlesOf(series);
  const closing = mode === 'line' ? closingLine(candles, scale) : null;
  const lineAt = (kind: Mark['kind']) =>
    horizontals(placed.inside.filter((m) => m.kind === kind).map((m) => yOf(scale, m.price)), scale.plotRight);
  const tags = layoutTags(placed, scale, width, fontScale);
  const lastY = yOf(scale, price);

  const gesture = useChartGestures(scale, count, cross);

  return (
    <GestureDetector gesture={gesture} touchAction="pan-y">
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={label}
        testID="candle-chart"
        style={{ width, height: CHART_HEIGHT, overflow: 'hidden' }}
      >
        <Canvas style={StyleSheet.absoluteFill}>
          <Path
            path={horizontals(grid.map((g) => g.y), scale.plotRight)}
            color={colors.line}
            style="stroke"
            strokeWidth={1}
            opacity={0.7}
          />
          <CandleLayer paths={finishedPaths} bodies={mode === 'candles'} />
          <CandleLayer paths={lastPaths} bodies={mode === 'candles'} />
          {closing && (
            <>
              <Path path={closing.area} color={colors[trend]} opacity={0.1} />
              <Path path={closing.line} color={colors[trend]} style="stroke" strokeWidth={2} strokeJoin="round" />
            </>
          )}
          <Path path={lineAt('average')} color={colors.text} style="stroke" strokeWidth={1.2}>
            <DashPathEffect intervals={[6, 4]} />
          </Path>
          <Path path={lineAt('order')} color={colors.muted} style="stroke" strokeWidth={1.2}>
            <DashPathEffect intervals={[2, 4]} />
          </Path>
          <Path path={horizontals([lastY], scale.plotRight + 4)} color={colors.accentText} style="stroke" strokeWidth={1} />
          <Crosshair cross={cross} scale={scale} width={width} fontScale={fontScale} />
        </Canvas>

        <View aria-hidden style={styles.labels}>
          {grid
            .filter(({ y }) => Math.abs(y - lastY) > LABEL_GAP * fontScale)
            .map(({ value, y }) => (
              <YieldToCrosshair key={value} y={y} gap={LABEL_GAP * fontScale} cross={cross}>
                <Money size={12} leading={16 / 12} color="muted" style={[styles.price, { top: y - 8 * fontScale }]}>
                  {plain(value)}
                </Money>
              </YieldToCrosshair>
            ))}
          {labelAt.map((i) => {
            const at = candles[i];
            return (
              at && (
                <View key={i} style={[styles.time, { left: xOf(scale, i) - TIME_WIDTH / 2 }]}>
                  <Text size={12} leading={16 / 12} color="muted" align="center" numberOfLines={1}>
                    {candleLabel(timeframe, at.t)}
                  </Text>
                </View>
              )
            );
          })}
          {tags.map((tag) => (
            <View key={tag.key} style={[styles.tag, { left: tag.x, top: tag.y, backgroundColor: colors.raised }]}>
              <Money size={12} leading={18 / 12} numberOfLines={1}>
                {tag.label}
              </Money>
            </View>
          ))}
          <YieldToCrosshair y={lastY} gap={LAST_PRICE_GAP * fontScale} cross={cross}>
            <View style={[styles.tag, styles.last, { top: lastY - 10 * fontScale, backgroundColor: colors.accent }]}>
              <Money size={12} weight={600} leading={20 / 12} color="onAccent">
                {plain(price)}
              </Money>
            </View>
          </YieldToCrosshair>
        </View>
      </View>
    </GestureDetector>
  );
}

const TIME_WIDTH = 60;

const styles = StyleSheet.create({
  labels: { ...StyleSheet.absoluteFill, pointerEvents: 'none' },
  price: { position: 'absolute', right: 8 },
  time: { position: 'absolute', top: TIME_TOP, width: TIME_WIDTH },
  tag: { position: 'absolute', paddingHorizontal: 6, borderRadius: 5 },
  last: { right: 2 },
});
