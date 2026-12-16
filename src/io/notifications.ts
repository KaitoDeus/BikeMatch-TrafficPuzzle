/**
 * Cross-platform notification helper:
 * - Browser: Web Notifications API (+ Service Worker when available)
 * - Mobile (Capacitor): LocalNotifications plugin hook if running natively
 */

interface CapacitorLike {
  isNativePlatform?: () => boolean;
  Plugins?: {
    LocalNotifications?: {
      requestPermissions?: () => Promise<{ display?: string }>;
      schedule?: (opts: {
        notifications: Array<{
          id: number;
          title: string;
          body: string;
          schedule?: { at: Date };
        }>;
      }) => Promise<void>;
      cancel?: (opts: { notifications: Array<{ id: number }> }) => Promise<void>;
    };
  };
}

const HEART_NOTIF_ID = 1001;

function getCapacitor(): CapacitorLike | null {
  if (typeof window === 'undefined') return null;
  return (window as unknown as { Capacitor?: CapacitorLike }).Capacitor ?? null;
}

export async function requestNotificationPermission(): Promise<boolean> {
  const cap = getCapacitor();
  if (cap?.isNativePlatform?.() && cap.Plugins?.LocalNotifications?.requestPermissions) {
    try {
      const res = await cap.Plugins.LocalNotifications.requestPermissions();
      return res.display === 'granted';
    } catch {
      return false;
    }
  }

  if (typeof Notification === 'undefined') return false;
  if (Notification.permission === 'granted') return true;
  if (Notification.permission === 'denied') return false;

  try {
    const perm = await Notification.requestPermission();
    return perm === 'granted';
  } catch {
    return false;
  }
}

export async function scheduleHeartFullNotification(
  enabled: boolean,
  nextHeartAt: number | null
): Promise<void> {
  const cap = getCapacitor();
  const localNotifs = cap?.Plugins?.LocalNotifications;
  if (cap?.isNativePlatform?.() && localNotifs) {
    try {
      await localNotifs.cancel?.({ notifications: [{ id: HEART_NOTIF_ID }] });
      if (enabled && nextHeartAt && nextHeartAt > Date.now()) {
        await localNotifs.schedule?.({
          notifications: [
            {
              id: HEART_NOTIF_ID,
              title: 'Bike Match · Hearts Refilled!',
              body: 'A new Heart is ready! Hop back on your scooter.',
              schedule: { at: new Date(nextHeartAt) },
            },
          ],
        });
      }
    } catch {
      // Ignore native plugin errors
    }
  }
}

export function notifyHeartsFullNow(enabled: boolean): void {
  if (!enabled || typeof Notification === 'undefined') return;
  if (Notification.permission !== 'granted') return;
  try {
    new Notification('Bike Match · Hearts Refilled!', {
      body: 'Your hearts are ready! Tap to ride the next city stage.',
      icon: './favicon.svg',
    });
  } catch {
    // Ignore browser restrictions
  }
}
