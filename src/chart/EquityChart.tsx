import { Canvas, DashPathEffect, Path } from '@shopify/react-native-skia';
import { View } from 'react-native';

import type { ColorName } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

import { horizontals, lineInBox } from './paths';
import { EQUITY_HEIGHT } from './scales';

export type EquityChartProps = {
  /** Portfolio value over the range, oldest first. */
  values: readonly number[];
  color: ColorName;
  width: number;
};

/** Portfolio value against a dashed line at where the range began. */
export function EquityChart({ values, color, width }: EquityChartProps) {
  const colors = useTheme();
  const { line, startY } = lineInBox(values, { width, top: 6, height: 102, slots: values.length - 1 });
  return (
    <View accessible accessibilityRole="image" accessibilityLabel="Portfolio value over time">
      <Canvas style={{ width, height: EQUITY_HEIGHT }}>
        <Path path={horizontals([startY], width)} color={colors.line} style="stroke" strokeWidth={1}>
          <DashPathEffect intervals={[3, 4]} />
        </Path>
        <Path path={`${line}V${EQUITY_HEIGHT}H0Z`} color={colors[color]} opacity={0.1} />
        <Path path={line} color={colors[color]} style="stroke" strokeWidth={2} strokeJoin="round" />
      </Canvas>
    </View>
  );
}
