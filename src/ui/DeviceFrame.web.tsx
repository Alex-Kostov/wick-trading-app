import { createContext, type ReactNode, useContext, useEffect, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaFrameContext, SafeAreaInsetsContext } from 'react-native-safe-area-context';
import Svg, { Path, Rect } from 'react-native-svg';

import { useScheme, useTheme } from '@/theme/useTheme';

import { Text } from './Text';

const PHONE = { width: 390, height: 844 };
const PHONE_INSETS = { top: 47, bottom: 24, left: 0, right: 0 };
/** Windows narrower than this are phones, where the app fills the browser. */
const FRAME_FROM = 520;
const MARGIN = 16;
const BEZEL = 10;

const ScreenContext = createContext<{ width: number; height: number } | null>(null);

/** Size of the app itself, which is smaller than the window when it sits in the frame. */
export function useScreen(): { width: number; height: number } {
  const window = useWindowDimensions();
  return useContext(ScreenContext) ?? { width: window.width, height: window.height };
}

const clock = () => new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: false });

function StatusBar() {
  const colors = useTheme();
  const [time, setTime] = useState(clock);
  useEffect(() => {
    const timer = setInterval(() => setTime(clock()), 5_000);
    return () => clearInterval(timer);
  }, []);
  return (
    <View aria-hidden style={styles.statusBar}>
      <Text size={15} weight={600}>
        {time}
      </Text>
      <Svg width={46} height={14} viewBox="0 0 46 14" fill="none">
        <Path d="M1 12V9M5 12V7M9 12V4.5M13 12V2" stroke={colors.text} strokeWidth={2.4} strokeLinecap="round" />
        <Rect x={21.5} y={1.5} width={21} height={11} rx={3.5} stroke={colors.text} opacity={0.5} />
        <Rect x={23.5} y={3.5} width={15} height={7} rx={1.8} fill={colors.text} />
        <Path d="M44.6 5.5v3" stroke={colors.text} strokeWidth={1.6} strokeLinecap="round" opacity={0.5} />
      </Svg>
    </View>
  );
}

/** Phones get the app edge to edge. Wider windows show it at phone size, with a phone's safe areas. */
export function DeviceFrame({ children }: { children: ReactNode }) {
  const window = useWindowDimensions();
  const colors = useTheme();
  const scheme = useScheme();

  // The page behind the app follows the theme, so overscroll and browser bars match.
  useEffect(() => {
    document.documentElement.style.colorScheme = scheme;
    document.body.style.backgroundColor = colors.bg;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', colors.bg);
  }, [scheme, colors.bg]);

  if (window.width < FRAME_FROM) return children;

  const screen = { width: PHONE.width, height: Math.min(PHONE.height, window.height - 2 * (MARGIN + BEZEL)) };
  return (
    <View style={[styles.desk, { backgroundColor: scheme === 'dark' ? '#06090A' : '#DDE4E1' }]}>
      <View style={[styles.phone, { borderColor: scheme === 'dark' ? '#27343A' : '#10191B' }]}>
        <View style={[styles.screen, screen, { backgroundColor: colors.bg }]}>
          <ScreenContext value={screen}>
            <SafeAreaFrameContext value={{ x: 0, y: 0, ...screen }}>
              <SafeAreaInsetsContext value={PHONE_INSETS}>
                {children}
                <StatusBar />
              </SafeAreaInsetsContext>
            </SafeAreaFrameContext>
          </ScreenContext>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  desk: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  phone: { borderWidth: BEZEL, borderRadius: 54, overflow: 'hidden', boxShadow: '0 24px 70px rgba(0, 0, 0, 0.35)' },
  screen: { overflow: 'hidden', borderRadius: 44 },
  statusBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: PHONE_INSETS.top,
    paddingHorizontal: 28,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    pointerEvents: 'none',
  },
});
