import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { type EdgeInsets, useSafeAreaInsets } from 'react-native-safe-area-context';

import { useToggleTheme, useTheme } from '@/theme/useTheme';
import { GUTTER } from '@/theme/tokens';

import { IconButton, TOUCH } from './Button';
import type { ICONS } from './Icon';
import { Text } from './Text';

/** Space under a button at the bottom of the screen, on phones with and without a home bar. */
export const bottomPadding = (insets: EdgeInsets): number => Math.max(16, insets.bottom + 6);

export function Screen({ children }: { children: ReactNode }) {
  const colors = useTheme();
  return <View style={[styles.screen, { backgroundColor: colors.bg }]}>{children}</View>;
}

/** Large title of the three tabs, with the dark and light switch. */
export function TabHeader({ title }: { title: string }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.tabHeader, { paddingTop: insets.top + 7 }]}>
      <Text size={28} weight={700} leading={1.2} tracking={-0.02} accessibilityRole="header">
        {title}
      </Text>
      <IconButton
        icon="theme"
        label="Switch between dark and light"
        onPress={useToggleTheme()}
        color="muted"
        size={22}
      />
    </View>
  );
}

type NavHeaderProps = {
  icon: Extract<keyof typeof ICONS, 'back' | 'close'>;
  label: string;
  onPress: () => void;
  title: string;
  /** Second line, such as the company name or live price. */
  children?: ReactNode;
  action?: ReactNode;
};

/** Centered title with one button on the left and room for another on the right. */
export function NavHeader({ icon, label, onPress, title, children, action }: NavHeaderProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.navHeader, { paddingTop: insets.top + 3 }]}>
      <IconButton icon={icon} label={label} onPress={onPress} stroke={2} />
      <View style={styles.navTitle}>
        <Text size={17} weight={700} leading={1.25} accessibilityRole="header">
          {title}
        </Text>
        {children}
      </View>
      <View style={styles.navAction}>{action}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  tabHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: GUTTER, paddingRight: 12, paddingBottom: 6 },
  navHeader: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8 },
  navTitle: { flex: 1, alignItems: 'center' },
  navAction: { width: TOUCH },
});
