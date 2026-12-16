import type { Candle } from '@/domain/types';

export const CHART_HEIGHT = 284;
export const EQUITY_HEIGHT = 116;
export const SPARKLINE = { width: 72, height: 32 };

const LEFT = 8;
/** Room on the right for price labels at normal text size. */
const AXIS_WIDTH = 60;
const PLOT_PADDING = 12;
const RANGE_PADDING = 0.06;
const VOLUME_HEIGHT = 38;
const VOLUME_BASE = 256;
const PLOT_BOTTOM = 210;
const PLOT_BOTTOM_WITH_TAGS = 186;
const PLOT_TOP = 10;
const TAG_HEIGHT = 18;

export type Extent = { low: number; high: number; maxVolume: number };

/** Everything needed to place a candle. Plain numbers, so it can be read on the UI thread. */
export type Scale = {
  /** Price at the bottom and top of the plot, in cents. */
  low: number;
  high: number;
  maxVolume: number;
  top: number;
  plotHeight: number;
  /** Where grid lines end and price labels begin. */
  plotRight: number;
  slot: number;
  bodyWidth: number;
};

export function extentOf(candles: readonly Candle[]): Extent {
  const extent = { low: Infinity, high: -Infinity, maxVolume: 0 };
  for (const k of candles) {
    extent.low = Math.min(extent.low, k.l);
    extent.high = Math.max(extent.high, k.h);
    extent.maxVolume = Math.max(extent.maxVolume, k.v);
  }
  return extent;
}

/** Adds a little space above and below the candles. */
export function paddedRange({ low, high }: Pick<Extent, 'low' | 'high'>): { low: number; high: number } {
  const padding = (high - low || 1) * RANGE_PADDING;
  return { low: low - padding, high: high + padding };
}

type ScaleInput = Extent & {
  width: number;
  slots: number;
  /** True when some mark sits off the scale, which needs a row of its own at that edge. */
  tagsAbove: boolean;
  tagsBelow: boolean;
  fontScale: number;
};

export function makeScale({ width, slots, tagsAbove, tagsBelow, fontScale, maxVolume, ...extent }: ScaleInput): Scale {
  const plotRight = width - AXIS_WIDTH * fontScale;
  const slot = (plotRight - PLOT_PADDING) / slots;
  const top = tagsAbove ? PLOT_PADDING + TAG_HEIGHT * fontScale : PLOT_TOP;
  return {
    ...paddedRange(extent),
    maxVolume,
    top,
    plotHeight: (tagsBelow ? PLOT_BOTTOM_WITH_TAGS : PLOT_BOTTOM) - top,
    plotRight,
    slot,
    bodyWidth: Math.max(2.6, Math.min(9, slot * 0.64)),
  };
}

export function xOf(scale: Scale, index: number): number {
  'worklet';
  return LEFT + (index + 0.5) * scale.slot;
}

export function yOf(scale: Scale, price: number): number {
  'worklet';
  return scale.top + ((scale.high - price) / (scale.high - scale.low)) * scale.plotHeight;
}

export function priceAt(scale: Scale, y: number): number {
  'worklet';
  return scale.high - ((y - scale.top) / scale.plotHeight) * (scale.high - scale.low);
}

/** The candle under a finger, held to the ones that exist. */
export function indexAt(scale: Scale, x: number, count: number): number {
  'worklet';
  return Math.max(0, Math.min(count - 1, Math.floor((x - LEFT) / scale.slot)));
}

export function clampToPlot(scale: Scale, y: number): number {
  'worklet';
  return Math.max(scale.top, Math.min(scale.top + scale.plotHeight, y));
}

export function volumeBar(scale: Scale, volume: number): { y: number; height: number } {
  const height = (volume / scale.maxVolume) * VOLUME_HEIGHT;
  return { y: VOLUME_BASE - height, height };
}

/** Round prices for the grid, about four of them. */
export function gridPrices(scale: Scale): number[] {
  const raw = (scale.high - scale.low) / 4;
  const magnitude = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 2.5, 5, 10].map((s) => s * magnitude).find((s) => s >= raw) ?? raw;
  const prices: number[] = [];
  for (let i = Math.ceil(scale.low / step); i * step < scale.high; i++) prices.push(i * step);
  return prices;
}
