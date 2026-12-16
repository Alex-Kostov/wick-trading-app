import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

// Haptics are a nicety: a device without them should never cause an error. Browsers only have
// a plain buzz, which feels wrong on every candle, so the web version stays still.
const supported = Platform.OS !== 'web';
const ignore = () => {};

/** A light tick, as the crosshair moves from candle to candle. */
export function tickHaptic(): void {
  if (supported) Haptics.selectionAsync().catch(ignore);
}

/** An order filled. */
export function notifyFill(): void {
  if (supported) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(ignore);
}
