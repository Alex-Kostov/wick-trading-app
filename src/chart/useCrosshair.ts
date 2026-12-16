import { type SharedValue, useSharedValue } from 'react-native-reanimated';

/** Lives on the UI thread. `index` is the selected candle, or -1 when nothing is selected. */
export type CrosshairState = { index: SharedValue<number>; y: SharedValue<number> };

export function useCrosshair(): CrosshairState {
  const index = useSharedValue(-1);
  const y = useSharedValue(0);
  return { index, y };
}
