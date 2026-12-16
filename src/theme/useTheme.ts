import { useColorScheme } from 'react-native';

import { useAccountStore } from '@/state/account';

import { type Scheme, TOKENS, type Tokens } from './tokens';

export function useScheme(): Scheme {
  const system: Scheme = useColorScheme() === 'light' ? 'light' : 'dark';
  const chosen = useAccountStore((s) => s.theme);
  return chosen === 'system' ? system : chosen;
}

export function useTheme(): Tokens {
  return TOKENS[useScheme()];
}

/**
 * Switches between dark and light. Going back to what the device uses
 * also goes back to following the device.
 */
export function useToggleTheme(): () => void {
  const system: Scheme = useColorScheme() === 'light' ? 'light' : 'dark';
  const scheme = useScheme();
  return () => {
    const next: Scheme = scheme === 'dark' ? 'light' : 'dark';
    useAccountStore.getState().setTheme(next === system ? 'system' : next);
  };
}
