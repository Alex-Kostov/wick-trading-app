import { StyleSheet, View } from 'react-native';

import { useFontScale } from '@/theme/fontScale';
import type { ColorName } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

import { Money, Text } from './Text';

export type Fact = { label: string; value: string; color?: ColorName };

/** Full-width lines with a label on the left and a number on the right. */
export function FactRows({ facts, height }: { facts: readonly Fact[]; height: number }) {
  const colors = useTheme();
  const scale = useFontScale();
  return facts.map((fact) => (
    <View key={fact.label} style={[styles.row, { minHeight: height * scale, borderTopColor: colors.line }]}>
      <Text size={15} color="muted" style={styles.shrink}>
        {fact.label}
      </Text>
      <Money size={15} weight={500} color={fact.color}>
        {fact.value}
      </Money>
    </View>
  ));
}

/** Large text needs wider columns to keep each amount on one line. */
const TWO_COLUMNS_FROM = 1.1;

/** Facts in three columns, or two with large text, label above number. */
export function FactGrid({ facts }: { facts: readonly Fact[] }) {
  const columns = useFontScale() > TWO_COLUMNS_FROM ? [0, 1] : [0, 1, 2];
  const rows: Fact[][] = [];
  for (let i = 0; i < facts.length; i += columns.length) rows.push(facts.slice(i, i + columns.length));
  return (
    <View style={styles.grid}>
      {rows.map((row) => (
        <View key={row[0]!.label} style={styles.gridRow}>
          {columns.map((i) => {
            const fact = row[i];
            return (
              <View key={i} style={styles.cell} accessible={fact !== undefined}>
                {fact && (
                  <>
                    <Text size={13} color="muted">
                      {fact.label}
                    </Text>
                    <Money size={15} weight={500} color={fact.color}>
                      {fact.value}
                    </Money>
                  </>
                )}
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, borderTopWidth: 1, paddingVertical: 4 },
  shrink: { flexShrink: 1 },
  grid: { gap: 10 },
  gridRow: { flexDirection: 'row', gap: 12 },
  cell: { flex: 1, gap: 2 },
});
