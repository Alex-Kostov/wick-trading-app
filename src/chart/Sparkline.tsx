import { Canvas, DashPathEffect, Path } from '@shopify/react-native-skia';
import { memo } from 'react';

import { FRAMES, type Series } from '@/market/series';
import type { ColorName } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

import { horizontals, lineInBox } from './paths';
import { SPARKLINE } from './scales';

export type SparklineProps = {
  /** Today's candles. */
  series: Series;
  prevClose: number;
  color: ColorName;
};

/** Today's closes against a dashed line at the previous close. */
export const Sparkline = memo(function Sparkline({ series, prevClose, color }: SparklineProps) {
  const colors = useTheme();
  const values = [prevClose, ...series.done.map((k) => k.c), series.last.c];
  const { line, startY } = lineInBox(values, { width: SPARKLINE.width, top: 2, height: 28, slots: FRAMES['1D'].slots });
  return (
    <Canvas style={SPARKLINE} aria-hidden>
      <Path path={horizontals([startY], SPARKLINE.width)} color={colors.line} style="stroke" strokeWidth={1}>
        <DashPathEffect intervals={[2, 3]} />
      </Path>
      <Path path={line} color={colors[color]} style="stroke" strokeWidth={1.6} strokeJoin="round" />
    </Canvas>
  );
});
