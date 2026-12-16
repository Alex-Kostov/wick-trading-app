import { LoadSkiaWeb } from '@shopify/react-native-skia/lib/module/web';
import { Component, type ComponentType, lazy, type ReactNode, Suspense } from 'react';
import { StyleSheet, View } from 'react-native';

import { Skeleton } from '@/ui/Skeleton';
import { Text } from '@/ui/Text';

import type { CandleChartProps } from './CandleChart';
import type { EquityChartProps } from './EquityChart';
import { CHART_HEIGHT, EQUITY_HEIGHT, SPARKLINE } from './scales';
import type { SparklineProps } from './Sparkline';

// Skia marks its web canvases as Display P3 while drawing plain sRGB values, which makes every color
// in a chart more vivid than the same color in the text next to it. Keeping sRGB makes them match.
for (const context of [globalThis.WebGLRenderingContext, globalThis.WebGL2RenderingContext]) {
  if (context && 'drawingBufferColorSpace' in context.prototype) {
    Object.defineProperty(context.prototype, 'drawingBufferColorSpace', { get: () => 'srgb', set: () => {} });
  }
}

// On web Skia is a WebAssembly file of a few megabytes. It starts downloading with the app,
// and charts show a placeholder until it is ready. Everything else works in the meantime.
const skia = LoadSkiaWeb({ locateFile: (file) => `/${file}` });

/** Keeps the app working in a browser that cannot run WebGL or WebAssembly. */
class ChartBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError = () => ({ failed: true });
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function whenSkiaIsReady<Props extends object>(
  load: () => Promise<ComponentType<Props>>,
  Placeholder: ComponentType<Props>,
  Failed: ComponentType<Props>,
): ComponentType<Props> {
  const Chart = lazy(() => skia.then(load).then((component) => ({ default: component }))) as ComponentType<Props>;
  return function SkiaChart(props: Props) {
    return (
      <ChartBoundary fallback={<Failed {...props} />}>
        <Suspense fallback={<Placeholder {...props} />}>
          <Chart {...props} />
        </Suspense>
      </ChartBoundary>
    );
  };
}

function Unavailable({ height }: { height: number }) {
  return (
    <View style={[styles.message, { height }]}>
      <Text size={14} color="muted" align="center">
        This browser can&apos;t draw the chart. Prices and orders still work.
      </Text>
    </View>
  );
}

export const CandleChart = whenSkiaIsReady<CandleChartProps>(
  () => import('./CandleChart').then((m) => m.CandleChart),
  () => (
    <View style={[styles.padded, { height: CHART_HEIGHT }]}>
      <Skeleton height={CHART_HEIGHT - 40} />
    </View>
  ),
  () => <Unavailable height={CHART_HEIGHT} />,
);

export const EquityChart = whenSkiaIsReady<EquityChartProps>(
  () => import('./EquityChart').then((m) => m.EquityChart),
  () => (
    <View style={[styles.padded, { height: EQUITY_HEIGHT }]}>
      <Skeleton height={EQUITY_HEIGHT - 40} />
    </View>
  ),
  () => <Unavailable height={EQUITY_HEIGHT} />,
);

export const Sparkline = whenSkiaIsReady<SparklineProps>(
  () => import('./Sparkline').then((m) => m.Sparkline),
  () => (
    <View style={styles.sparkline}>
      <Skeleton height={24} />
    </View>
  ),
  () => <View style={styles.sparkline} />,
);

const styles = StyleSheet.create({
  padded: { padding: 20 },
  message: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 40 },
  sparkline: { ...SPARKLINE, justifyContent: 'center' },
});
