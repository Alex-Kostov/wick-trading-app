import type { DimensionValue } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';

import { useTheme } from '@/theme/useTheme';

const PULSE = { '50%': { opacity: 0.45 } };

/** A grey block that stands in for content on its way. */
export function Skeleton({ width = '100%', height }: { width?: DimensionValue; height: number }) {
  const colors = useTheme();
  const reducedMotion = useReducedMotion();
  return (
    <Animated.View
      aria-hidden
      style={[
        { width, height, borderRadius: 6, backgroundColor: colors.raised },
        !reducedMotion && {
          animationName: PULSE,
          animationDuration: '1.4s',
          animationTimingFunction: 'ease-in-out',
          animationIterationCount: 'infinite',
        },
      ]}
    />
  );
}
