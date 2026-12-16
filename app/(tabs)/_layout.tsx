import { type BottomTabBarProps, Tabs } from 'expo-router/js-tabs';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useFontScale } from '@/theme/fontScale';
import { useTheme } from '@/theme/useTheme';
import { Touch } from '@/ui/Button';
import { Icon } from '@/ui/Icon';
import { Text } from '@/ui/Text';

// Without this, leaving a stock that was opened from a link could land on another tab.
export const unstable_settings = { initialRouteName: 'markets' };

const TABS = [
  { name: 'markets', label: 'Markets' },
  { name: 'portfolio', label: 'Portfolio' },
  { name: 'orders', label: 'Orders' },
] as const;

function TabBar({ state, navigateToTab }: BottomTabBarProps) {
  const colors = useTheme();
  const insets = useSafeAreaInsets();
  const scale = useFontScale();
  return (
    <View
      accessibilityRole="tablist"
      style={[styles.bar, { backgroundColor: colors.surface, borderTopColor: colors.line, paddingBottom: insets.bottom }]}
    >
      {state.routes.map((route, index) => {
        const tab = TABS.find((t) => t.name === route.name);
        if (!tab) return null;
        const { name, label } = tab;
        const selected = index === state.index;
        return (
          <Touch
            key={route.key}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={label}
            onPress={() => navigateToTab(route.key)}
            style={[styles.tab, { minHeight: 57 * scale }]}
          >
            <Icon name={name} color={selected ? colors.accentText : colors.muted} />
            <Text size={12} weight={600} color={selected ? 'accentText' : 'muted'}>
              {label}
            </Text>
          </Touch>
        );
      })}
    </View>
  );
}

export default function TabsLayout() {
  const colors = useTheme();
  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.bg } }}
    >
      {TABS.map(({ name, label }) => (
        <Tabs.Screen key={name} name={name} options={{ title: label }} />
      ))}
    </Tabs>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', borderTopWidth: 1 },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3 },
});
