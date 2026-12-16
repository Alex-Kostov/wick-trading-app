import type { ReactNode } from 'react';
import { Pressable, type PressableProps, type StyleProp, StyleSheet, type ViewStyle } from 'react-native';

import { useFontScale } from '@/theme/fontScale';
import type { ColorName } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

import { Icon, type ICONS } from './Icon';
import { Text } from './Text';

export const TOUCH = 44;

type TouchProps = Omit<PressableProps, 'style' | 'children'> & {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
};

/** Anything that can be pressed. Dims while held, like every button in the prototype. */
export function Touch({ style, children, ...rest }: TouchProps) {
  return (
    <Pressable
      accessibilityRole="button"
      {...rest}
      style={({ pressed }) => [style, pressed && !rest.disabled && styles.pressed]}
    >
      {children}
    </Pressable>
  );
}

type ButtonProps = {
  label: string;
  onPress: () => void;
  background?: ColorName;
  color?: ColorName;
  height?: number;
  weight?: 600 | 700;
  disabled?: boolean;
  testID?: string;
  style?: StyleProp<ViewStyle>;
};

/** A full-width action. Turns grey when disabled. */
export function Button({
  label,
  onPress,
  background,
  color = 'text',
  height = 54,
  weight = 700,
  disabled = false,
  testID,
  style,
}: ButtonProps) {
  const colors = useTheme();
  const fill = disabled ? 'raised' : background;
  return (
    <Touch
      testID={testID}
      onPress={onPress}
      disabled={disabled}
      accessibilityState={{ disabled }}
      style={[styles.button, { minHeight: height }, fill && { backgroundColor: colors[fill] }, style]}
    >
      <Text weight={weight} color={disabled ? 'muted' : color}>
        {label}
      </Text>
    </Touch>
  );
}

type IconButtonProps = {
  icon: keyof typeof ICONS;
  label: string;
  onPress: () => void;
  color?: ColorName;
  size?: number;
  stroke?: number;
  filled?: boolean;
};

export function IconButton({ icon, label, onPress, color = 'text', ...look }: IconButtonProps) {
  const colors = useTheme();
  return (
    <Touch onPress={onPress} accessibilityLabel={label} style={styles.icon}>
      <Icon name={icon} color={colors[color]} {...look} />
    </Touch>
  );
}

type PillProps = {
  label: string;
  onPress: () => void;
  /** Says more than the visible label when that is not enough on its own. */
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
};

/** Small outlined action, such as 25% or Cancel order. */
export function Pill({ label, onPress, accessibilityLabel, style }: PillProps) {
  const colors = useTheme();
  const scale = useFontScale();
  return (
    <Touch onPress={onPress} accessibilityLabel={accessibilityLabel} style={[styles.pill, { minHeight: Math.max(TOUCH, 36 * scale), borderColor: colors.line }, style]}>
      <Text size={15} weight={600}>
        {label}
      </Text>
    </Touch>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.7 },
  button: { borderRadius: 14, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  icon: { width: TOUCH, height: TOUCH, alignItems: 'center', justifyContent: 'center' },
  pill: { borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
