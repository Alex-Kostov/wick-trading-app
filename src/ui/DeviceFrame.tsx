import type { ReactNode } from 'react';
import { useWindowDimensions } from 'react-native';

/** On a phone the app already has a device around it. The web version draws one on wide windows. */
export function DeviceFrame({ children }: { children: ReactNode }) {
  return children;
}

export function useScreen(): { width: number; height: number } {
  const { width, height } = useWindowDimensions();
  return { width, height };
}
