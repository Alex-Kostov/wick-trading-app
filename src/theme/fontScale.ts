import { useWindowDimensions } from 'react-native';

import { MAX_FONT_SCALE } from './tokens';

/** How much larger than designed text is drawn, from 1 to 1.3. Use it to size anything that holds text. */
export function useFontScale(): number {
  return Math.min(MAX_FONT_SCALE, Math.max(1, useWindowDimensions().fontScale));
}

/** Native text scales by itself, so fonts need no help. */
export const textMultiplier = (_scale: number): number => 1;
