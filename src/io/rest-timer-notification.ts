import * as Notifications from 'expo-notifications';
// External: a named import, because eslint-plugin-import can't follow this enum through the package's namespace.
import { AndroidImportance } from 'expo-notifications';

const CHANNEL_ID = 'rest-timer';
const NOTIFICATION_ID = 'rest-timer';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

let pending: Promise<void> = Promise.resolve();

export function syncRestTimerNotification(restEndsAt: Date | null): Promise<void> {
  pending = pending.then(() => sync(restEndsAt)).catch((error: unknown) => {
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
      // External: alarmClock (setAlarmClock()) arrives on time with the screen off, never deferred to save
      // battery. Without On-time Alerts, expo-notifications schedules it best effort instead,
      // which may arrive late.
      delivery: 'alarmClock',
    },
  });
}

// External: SCHEDULE_EXACT_ALARM, not USE_EXACT_ALARM: Play restricts that to alarm-clock and calendar apps.
// It is granted on Android 12 and 13, but denied by default for new installs on Android 14+.
export async function onTimeAlertsAllowed(): Promise<boolean> {
  try {
    return (await Notifications.getExactAlarmPermissionsAsync()).granted;
  } catch (error) {
    console.warn('Could not check whether On-time Alerts are allowed', error);
    return false;
  }
}

// External: revoking the permission on the system screen restarts the app, so this may never resolve.
export async function allowOnTimeAlerts(): Promise<boolean> {
  return (await Notifications.requestExactAlarmPermissionsAsync()).granted;
}

async function ensurePermission(): Promise<boolean> {
  // External: Android 13+ only shows the permission prompt once a channel exists. Creating it again is a no-op.
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: 'Rest Timer',
    description: 'Tells you when rest is over',
    importance: AndroidImportance.HIGH,
    vibrationPattern: [0, 400, 200, 400],
    sound: 'default',
  });
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (current.status !== 'undetermined') return false;
  return (await Notifications.requestPermissionsAsync()).granted;
}
