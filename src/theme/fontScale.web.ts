import { MAX_FONT_SCALE } from './tokens';

const BROWSER_DEFAULT = 16;

// React Native Web ignores the browser's text size setting, so read it from the root element.
const scale = Math.min(
  MAX_FONT_SCALE,
  Math.max(1, parseFloat(getComputedStyle(document.documentElement).fontSize) / BROWSER_DEFAULT || 1),
);

/** How much larger than designed text is drawn, from 1 to 1.3. Use it to size anything that holds text. */
export function useFontScale(): number {
  return scale;
}

export const textMultiplier = (fontScale: number): number => fontScale;
