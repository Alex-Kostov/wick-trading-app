import { Group, Line, RoundedRect, Text, useFont } from '@shopify/react-native-skia';
import { useDerivedValue } from 'react-native-reanimated';

import { plain } from '@/domain/money';
import { FONTS } from '@/theme/fonts';
import { useTheme } from '@/theme/useTheme';

import { priceAt, type Scale, xOf } from './scales';
import type { CrosshairState } from './useCrosshair';

const BOTTOM = 258;
const LABEL_HEIGHT = 20;
const LABEL_PADDING = 6;
/** Share of the font size one digit of Red Hat Mono takes. */
const DIGIT = 0.6;

type Props = { cross: CrosshairState; scale: Scale; width: number; fontScale: number };

/** Drawn inside the chart's canvas, so it follows the finger without waiting for React. */
export function Crosshair({ cross, scale, width, fontScale }: Props) {
  const colors = useTheme();
  const fontSize = 12 * fontScale;
  const font = useFont(FONTS.RedHatMono_600SemiBold, fontSize);
  const labelHeight = LABEL_HEIGHT * fontScale;
  const { index, y } = cross;

  const opacity = useDerivedValue(() => (index.get() < 0 ? 0 : 1));
  const top = useDerivedValue(() => ({ x: xOf(scale, Math.max(0, index.get())), y: 0 }));
  const bottom = useDerivedValue(() => ({ x: xOf(scale, Math.max(0, index.get())), y: BOTTOM }));
  const left = useDerivedValue(() => ({ x: 0, y: y.get() }));
  const right = useDerivedValue(() => ({ x: scale.plotRight + 4, y: y.get() }));

  const price = useDerivedValue(() => plain(priceAt(scale, y.get())));
  const labelWidth = useDerivedValue(() => price.get().length * DIGIT * fontSize + 2 * LABEL_PADDING);
  const labelX = useDerivedValue(() => width - 2 - labelWidth.get());
  const labelY = useDerivedValue(() => y.get() - labelHeight / 2);
  const textX = useDerivedValue(() => labelX.get() + LABEL_PADDING);
  const textY = useDerivedValue(() => y.get() + fontSize * 0.34);

  return (
    <Group opacity={opacity}>
      <Line p1={top} p2={bottom} color={colors.text} strokeWidth={1} opacity={0.75} />
      <Line p1={left} p2={right} color={colors.text} strokeWidth={1} opacity={0.75} />
      <RoundedRect x={labelX} y={labelY} width={labelWidth} height={labelHeight} r={5} color={colors.text} />
      <Text x={textX} y={textY} text={price} font={font} color={colors.bg} />
    </Group>
  );
}
