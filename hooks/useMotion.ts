import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import * as Haptics from 'expo-haptics';

export type HapticKind = 'light' | 'success' | 'warning';

let cachedReduceMotion = false;

/**
 * Triggers subtle native haptic feedback via expo-haptics.
 * Disabled when OS reduce-motion is enabled and guaranteed never to throw.
 */
export function triggerHaptic(kind: HapticKind = 'light'): void {
  if (cachedReduceMotion) return;
  AccessibilityInfo.isReduceMotionEnabled()
    .then((reduce) => {
      cachedReduceMotion = reduce;
      if (reduce) return;
      if (kind === 'success') {
        return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
      if (kind === 'warning') {
        return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      }
      return Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    })
    .catch(() => undefined);
}

/**
 * Whether the OS has "Remove animations" / "Reduce motion" turned on.
 *
 * Read once at startup and kept in sync with the system setting. Components
 * must never call AccessibilityInfo themselves — everything goes through this
 * hook so the answer is consistent across the app and there is one place to
 * change if the policy changes.
 */
export function useReduceMotion(): boolean {
  const [reduceMotion, setReduceMotion] = useState(cachedReduceMotion);

  useEffect(() => {
    let active = true;

    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        cachedReduceMotion = enabled;
        if (active) setReduceMotion(enabled);
      })
      .catch(() => undefined);

    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', (enabled) => {
      cachedReduceMotion = enabled;
      setReduceMotion(enabled);
    });

    return () => {
      active = false;
      sub.remove();
    };
  }, []);

  return reduceMotion;
}

/**
 * Motion helpers derived from the reduce-motion setting.
 */
export function useMotion() {
  const reduceMotion = useReduceMotion();
  return {
    /** False when the user has asked for no motion. */
    enabled: !reduceMotion,
    reduceMotion,
    reducedMotion: reduceMotion,
    /** Stagger delay, collapsed to 0 when motion is off. */
    stagger: (delay: number) => (reduceMotion ? 0 : delay),
  };
}
