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

export function getEffectiveNotificationState(prefEnabled: boolean): boolean {
  const cap = getCapacitor();
  if (cap?.isNativePlatform?.()) return prefEnabled;
  if (typeof Notification === 'undefined') return false;
  return prefEnabled && Notification.permission === 'granted';
}

export function observeBrowserNotificationPermission(
  onChange: (granted: boolean) => void
): void {
  if (typeof navigator === 'undefined' || !navigator.permissions?.query) return;
  void navigator.permissions
    .query({ name: 'notifications' as PermissionName })
    .then((status) => {
      status.onchange = () => {
        onChange(status.state === 'granted');
      };
    })
    .catch(() => {
      // Ignore browsers that do not support permissions.query('notifications')
    });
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

let activeWebNotif: Notification | null = null;

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && activeWebNotif) {
      activeWebNotif.close();
      activeWebNotif = null;
    }
  });
}

/**
 * Realistic web notification:
 * - Tab hidden + permission granted -> native browser Notification (auto-closes on tab focus)
 * - Tab visible -> in-app toast callback
 */
export function notifySmart(
  enabled: boolean,
  title: string,
  body: string,
  onVisibleToast?: (msg: string) => void
): void {
  if (!enabled) return;

  if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
    onVisibleToast?.(`${title} · ${body}`);
    return;
  }

  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
  try {
    activeWebNotif?.close();
    activeWebNotif = new Notification(title, {
      body,
      icon: './favicon.svg',
      tag: 'bike-match-live',
    });
    activeWebNotif.onclick = () => {
      window.focus();
      activeWebNotif?.close();
      activeWebNotif = null;
    };
  } catch {
    // Ignore browser restrictions
  }
}

export function notifyHeartsFullNow(
  enabled: boolean,
  onVisibleToast?: (msg: string) => void
): void {
  notifySmart(
    enabled,
    'Bike Match · Hearts Refilled!',
    'Your hearts are ready! Tap to ride the next city stage.',
    onVisibleToast
  );
}
