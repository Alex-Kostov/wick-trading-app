import { StyleSheet, View } from 'react-native';

import { type Key, KEYS } from '@/domain/ticket';
import { useTheme } from '@/theme/useTheme';

import { Touch, TOUCH } from './Button';
import { Icon } from './Icon';
import { Money } from './Text';

const LABELS: Partial<Record<Key, string>> = { del: 'Delete', '.': 'Decimal point' };
const ROWS = [0, 3, 6, 9].map((from) => KEYS.slice(from, from + 3));

/** Number pad for shares and prices. The decimal point only works for prices. */
export function Keypad({ onPress, decimals }: { onPress: (key: Key) => void; decimals: boolean }) {
  const colors = useTheme();
  return (
    <View style={styles.pad}>
      {ROWS.map((row) => (
        <View key={row[0]} style={styles.row}>
          {row.map((key) => {
            const disabled = key === '.' && !decimals;
            return (
              <Touch
                key={key}
                onPress={() => onPress(key)}
                disabled={disabled}
                accessibilityLabel={LABELS[key] ?? key}
                accessibilityState={{ disabled }}
                style={[styles.key, disabled && styles.off]}
              >
                {key === 'del' ? (
                  <Icon name="delete" color={colors.text} size={26} stroke={1.7} />
                ) : (
                  <Money size={23} weight={500}>
                    {key}
                  </Money>
                )}
              </Touch>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  pad: { flexGrow: 1, gap: 2 },
  row: { flexGrow: 1, flexDirection: 'row', gap: 2 },
  key: { flex: 1, minHeight: TOUCH, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  off: { opacity: 0.25 },
});
