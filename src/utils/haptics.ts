import * as Haptics from 'expo-haptics';

export type HapticFeedbackKind = 'tap' | 'complete' | 'drag' | 'warning';

export async function triggerHaptic(
  kind: HapticFeedbackKind,
  enabled: boolean
): Promise<void> {
  if (!enabled) return;

  try {
    switch (kind) {
      case 'complete':
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        return;
      case 'drag':
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        return;
      case 'warning':
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        return;
      case 'tap':
      default:
        await Haptics.selectionAsync();
        return;
    }
  } catch {
    // Gracefully ignore when device does not support haptics
  }
}
