import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, SplashScreen, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { setBackgroundColorAsync } from 'expo-system-ui';
import { useEffect, useSyncExternalStore } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { useAccountStore } from '@/state/account';
import { useMarketEngine } from '@/state/market';
import { FONTS } from '@/theme/fonts';
import { useScheme, useTheme } from '@/theme/useTheme';
import { DeviceFrame } from '@/ui/DeviceFrame';
import { Toast } from '@/ui/Toast';

SplashScreen.preventAutoHideAsync();

// A link straight to a stock still has the tabs to go back to.
export const unstable_settings = { initialRouteName: '(tabs)' };

const { persist } = useAccountStore;

/** True once the saved account has been read from the device. */
const useSavedAccount = () => useSyncExternalStore(persist.onFinishHydration, persist.hasHydrated, persist.hasHydrated);

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(FONTS);
  const ready = useSavedAccount() && (fontsLoaded || fontError !== null);
  if (!ready) return null;
  return <App />;
}

function App() {
  const colors = useTheme();
  const scheme = useScheme();
  useMarketEngine();

  useEffect(() => {
    SplashScreen.hideAsync();
  }, []);
  useEffect(() => {
    setBackgroundColorAsync(colors.bg);
  }, [colors.bg]);

  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const theme = { ...base, colors: { ...base.colors, background: colors.bg, card: colors.surface, text: colors.text } };
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.bg }}>
      <ThemeProvider value={theme}>
        <DeviceFrame>
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="stock/[symbol]" />
            <Stack.Screen name="order/ticket" options={{ title: 'New order', animation: 'slide_from_bottom' }} />
            <Stack.Screen name="order/review" options={{ title: 'Review order' }} />
            <Stack.Screen name="order/receipt" options={{ title: 'Order placed', animation: 'fade', gestureEnabled: false }} />
          </Stack>
          <Toast />
        </DeviceFrame>
      </ThemeProvider>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
    </GestureHandlerRootView>
  );
}
