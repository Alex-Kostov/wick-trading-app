import { useEffect } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useSession } from '@/state/session';
import { useTheme } from '@/theme/useTheme';

import { Touch, TOUCH } from './Button';
import { Text } from './Text';

/** One short message at the top of the screen, sometimes with Undo. */
export function Toast() {
  const colors = useTheme();
  const insets = useSafeAreaInsets();
  const toast = useSession((s) => s.toast);
  const hideToast = useSession((s) => s.hideToast);

  // Android and web announce the live region by themselves.
  useEffect(() => {
    if (toast && Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(toast.text);
  }, [toast]);

  return (
    <View accessibilityLiveRegion="polite" style={[styles.place, { top: insets.top + 5 }]}>
      {toast && (
        <View style={[styles.toast, { backgroundColor: colors.text }]}>
          <Text size={15} weight={600} color="bg" style={styles.text}>
            {toast.text}
          </Text>
          {toast.undo && (
            <Touch
              onPress={() => {
                hideToast();
                toast.undo?.();
              }}
              style={styles.undo}
            >
              <Text size={15} weight={600} color="bg" style={styles.underline}>
                Undo
              </Text>
            </Touch>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  place: { position: 'absolute', left: 16, right: 16, zIndex: 5, pointerEvents: 'box-none' },
  toast: { minHeight: 52, borderRadius: 14, paddingVertical: 4, paddingLeft: 16, paddingRight: 8, flexDirection: 'row', alignItems: 'center' },
  text: { flex: 1, paddingVertical: 6 },
  undo: { minHeight: TOUCH, paddingHorizontal: 12, justifyContent: 'center' },
  underline: { textDecorationLine: 'underline' },
});
