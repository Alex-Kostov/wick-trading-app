import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';

import type { Side } from '@/domain/types';
import { onSideTone, sideTone } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

import { Touch, TOUCH } from './Button';
import { Text } from './Text';

type Option<T extends string> = { value: T; label: string };

type TextTabsProps<T extends string> = {
  options: readonly Option<T>[];
  /** Null when nothing is selected, as while searching. */
  value: T | null;
  onChange: (value: T) => void;
  /** Gives every tab the same width and underlines all of it. */
  even?: boolean;
  style?: StyleProp<ViewStyle>;
};

/** A row of text choices. The chosen one is brighter and underlined. */
export function TextTabs<T extends string>({ options, value, onChange, even = false, style }: TextTabsProps<T>) {
  const colors = useTheme();
  return (
    <View style={[styles.row, style]}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Touch
            key={option.value}
            onPress={() => onChange(option.value)}
            accessibilityState={{ selected }}
            style={even ? styles.even : styles.tab}
          >
            <View
              style={[styles.label, even && styles.fill, { borderBottomColor: selected ? colors.accentText : 'transparent' }]}
            >
              <Text size={even ? 14 : 15} weight={600} color={selected ? 'text' : 'muted'} numberOfLines={1}>
                {option.label}
              </Text>
            </View>
          </Touch>
        );
      })}
    </View>
  );
}

const SIDES: readonly Option<Side>[] = [
  { value: 'buy', label: 'Buy' },
  { value: 'sell', label: 'Sell' },
];

/** Buy or Sell. The chosen side takes its color. */
export function SideSwitch({ value, onChange }: { value: Side; onChange: (side: Side) => void }) {
  const colors = useTheme();
  return (
    <View style={[styles.segmented, { backgroundColor: colors.raised }]}>
      {SIDES.map((option) => {
        const selected = option.value === value;
        return (
          <Touch
            key={option.value}
            onPress={() => onChange(option.value)}
            accessibilityState={{ selected }}
            style={[styles.segment, selected && { backgroundColor: colors[sideTone(option.value)] }]}
          >
            <Text weight={700} color={selected ? onSideTone(option.value) : 'muted'}>
              {option.label}
            </Text>
          </Touch>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  tab: { minHeight: TOUCH, minWidth: TOUCH, paddingHorizontal: 12 },
  even: { minHeight: TOUCH, flex: 1 },
  fill: { alignSelf: 'stretch' },
  label: { flex: 1, minHeight: TOUCH, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 2, paddingTop: 2 },
  segmented: { flexDirection: 'row', padding: 3, borderRadius: 14 },
  segment: { flex: 1, minHeight: TOUCH, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
});
