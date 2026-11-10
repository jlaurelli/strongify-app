import * as Notifications from 'expo-notifications';
// A named import: eslint-plugin-import can't follow this enum through the package's namespace.
import { AndroidImportance } from 'expo-notifications';

/** The Android channel the Rest Timer notification is posted on, and its fixed identifier. */
const CHANNEL_ID = 'rest-timer';
const NOTIFICATION_ID = 'rest-timer';

// Shown even while the app is open: the lifter may be looking at another tab.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

let pending: Promise<void> = Promise.resolve();

/**
 * Brings the phone's Rest Timer notification in line with the stored rest end time: one
 * notification at `restEndsAt`, or none when it is null or already past. Calls run one after
 * another, so the last end time asked for always wins and at most one is ever scheduled.
 *
 * Asks for notification permission the first time a Rest Timer needs it. Without permission
 * nothing is scheduled; the on-screen countdown does not depend on it.
 */
export function syncRestTimerNotification(restEndsAt: Date | null): Promise<void> {
  pending = pending.then(() => sync(restEndsAt)).catch((error: unknown) => {
    // A failed notification must never break logging; the countdown still shows on screen.
    console.warn('Could not update the Rest Timer notification', error);
  });
  return pending;
}

async function sync(restEndsAt: Date | null): Promise<void> {
  await Notifications.cancelScheduledNotificationAsync(NOTIFICATION_ID);
  if (restEndsAt === null || restEndsAt.getTime() <= Date.now()) return;
  if (!(await ensurePermission())) return;
  await Notifications.scheduleNotificationAsync({
    identifier: NOTIFICATION_ID,
    content: { title: 'Rest is over', body: 'Time for your next Set.', sound: 'default' },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: restEndsAt,
      channelId: CHANNEL_ID,
      // setAlarmClock(): delivered on time with the screen off, never deferred to save battery.
      // Needs an exact alarm permission, or Android falls back to best effort, which may arrive late.
      // app.json declares USE_EXACT_ALARM (granted at install on Android 13+; Play restricts it to
      // alarm apps, but Strongify is sideloaded) and SCHEDULE_EXACT_ALARM (granted by default on 12).
      delivery: 'alarmClock',
    },
  });
}

async function ensurePermission(): Promise<boolean> {
  // Android 13+ only shows the permission prompt once a channel exists. Creating it again is a no-op.
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: 'Rest Timer',
    description: 'Tells you when rest is over',
    importance: AndroidImportance.HIGH,
    vibrationPattern: [0, 400, 200, 400],
    sound: 'default',
  });
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  // Asked once, on the first Rest Timer; a denial is respected rather than asked again.
  if (current.status !== 'undetermined') return false;
  return (await Notifications.requestPermissionsAsync()).granted;
}
