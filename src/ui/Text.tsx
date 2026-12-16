import { type StyleProp, Text as NativeText, type TextProps as NativeTextProps, type TextStyle } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';

import { MONO_FONT, TEXT_FONT } from '@/theme/fonts';
import { textMultiplier, useFontScale } from '@/theme/fontScale';
import { type ColorName, MAX_FONT_SCALE } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

type Common = Omit<NativeTextProps, 'style'> & {
  size?: number;
  color?: ColorName;
  /** Line height as a multiple of the size. */
  leading?: number;
  align?: TextStyle['textAlign'];
  style?: StyleProp<TextStyle>;
};

export type TextProps = Common & {
  weight?: keyof typeof TEXT_FONT;
  /** Letter spacing as a share of the size. */
  tracking?: number;
};

export type MoneyProps = Common & {
  weight?: keyof typeof MONO_FONT;
  tracking?: number;
  /** Fades between colors instead of jumping, for prices that just moved. */
  fade?: boolean;
};

const DEFAULT_LEADING = 1.3;
const MONO_TRACKING = -0.02;
const FADE_MS = 500;

function useTextStyle(
  fontFamily: string,
  { size = 16, color = 'text', leading = DEFAULT_LEADING, align, tracking = 0 }: Common & { tracking?: number },
): TextStyle {
  const colors = useTheme();
  const fontSize = size * textMultiplier(useFontScale());
  return {
    fontFamily,
    fontSize,
    lineHeight: Math.round(fontSize * leading * 2) / 2,
    letterSpacing: fontSize * tracking,
    color: colors[color],
    textAlign: align,
    includeFontPadding: false,
  };
}

export function Text({ size, color, leading, align, weight = 400, tracking, style, ...rest }: TextProps) {
  const base = useTextStyle(TEXT_FONT[weight], { size, color, leading, align, tracking });
  return <NativeText maxFontSizeMultiplier={MAX_FONT_SCALE} {...rest} style={[base, style]} />;
}

/** Text for numbers. Digits are all the same width, so a live price never shifts. */
export function Money({
  size,
  color,
  leading,
  align,
  weight = 400,
  tracking = MONO_TRACKING,
  fade = false,
  style,
  ...rest
}: MoneyProps) {
  const base = useTextStyle(MONO_FONT[weight], { size, color, leading, align, tracking });
  const reducedMotion = useReducedMotion();
  if (!fade) return <NativeText maxFontSizeMultiplier={MAX_FONT_SCALE} {...rest} style={[base, style]} />;
  return (
    <Animated.Text
      maxFontSizeMultiplier={MAX_FONT_SCALE}
      {...rest}
      style={[
        base,
        { transitionProperty: 'color', transitionDuration: reducedMotion ? 0 : FADE_MS },
        style,
      ]}
    />
  );
}
