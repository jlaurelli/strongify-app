import { act, fireEvent, screen } from 'expo-router/testing-library';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import * as Notifications from 'expo-notifications';
import { Alert } from 'react-native';

import { exportBackup } from '@/db/backup';
import { updateExercise } from '@/db/exercises';
import { createSeededTestDatabase } from '@/db/testing/test-database';
import { completeSet, getActiveWorkout, getWorkout, startWorkout, updateSet } from '@/db/workouts';
import { renderApp } from '@/testing/render-app';

const T0 = new Date(2026, 10, 9, 18, 0, 0);

/**
 * What the phone has scheduled. The expo-notifications mock is backed by this map so tests
 * check what would actually fire, not which calls were made.
 */
let scheduled: Map<string, Date>;

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Alert, 'alert');
  scheduled = new Map();
  const granted = { granted: true, status: 'granted', canAskAgain: true, expires: 'never' } as const;
  jest.mocked(Notifications.getPermissionsAsync).mockResolvedValue(granted as never);
  jest.mocked(Notifications.requestPermissionsAsync).mockResolvedValue(granted as never);
  jest.mocked(Notifications.getExactAlarmPermissionsAsync).mockResolvedValue(granted as never);
  jest.mocked(Notifications.scheduleNotificationAsync).mockImplementation(async ({ identifier, trigger }) => {
    const id = identifier ?? `n${scheduled.size}`;
    scheduled.set(id, new Date((trigger as { date: Date | number }).date));
    return id;
  });
  jest.mocked(Notifications.cancelScheduledNotificationAsync).mockImplementation(async (id) => {
    scheduled.delete(id);
  });
});

afterEach(async () => {
  // Let notification work finish against this test's schedule, not the next one's.
  await scheduledTimes();
  jest.restoreAllMocks();
});

/** The end times of every scheduled notification, once pending notification work has settled. */
async function scheduledTimes(): Promise<Date[]> {
  await act(async () => {
    for (let i = 0; i < 20; i++) await Promise.resolve();
  });
  return [...scheduled.values()];
}

/** Moves the clock to `time` and lets the screen's one-second tick catch up with it. */
async function atTime(time: Date) {
  jest.setSystemTime(time.getTime() - 1000);
  await act(async () => jest.advanceTimersByTime(1000));
}

function seconds(n: number) {
  return new Date(T0.getTime() + n * 1000);
}

/** A Push Workout in progress with every Set's weight filled in, shown on the Active Workout screen at T0. */
async function showPushWorkout(db = createSeededTestDatabase()) {
  const id = startWorkout(db, { routineId: 'push', now: T0 });
  for (const workoutExercise of getWorkout(db, id).exercises) {
    for (const set of workoutExercise.sets) updateSet(db, set.id, { load: 20 });
  }
  await renderApp(db, '/active-workout');
  await atTime(T0);
  return db;
}

async function startPushAndCompleteFirstSet() {
  const db = await showPushWorkout();
  await fireEvent.press(screen.getByRole('button', { name: 'Complete Set' }));
  return db;
}

describe('Rest Timer', () => {
  it('starts on a completed Set with the default rest time, counting down on screen', async () => {
    const db = await startPushAndCompleteFirstSet();

    expect(getActiveWorkout(db)?.restEndsAt).toEqual(seconds(180));
    expect(screen.getByLabelText('Rest Timer, 3:00 left')).toBeOnTheScreen();
    expect(screen.getByText(/Up next: Bench Press \(Barbell\), Set 2/)).toBeOnTheScreen();

    await act(async () => jest.advanceTimersByTime(65_000));
    expect(screen.getByLabelText('Rest Timer, 1:55 left')).toBeOnTheScreen();
  });

  it("uses the Exercise's own rest time", async () => {
    const db = createSeededTestDatabase();
    updateExercise(db, 'bench-press-barbell', { restSeconds: 90 });
    await showPushWorkout(db);
    await fireEvent.press(screen.getByRole('button', { name: 'Complete Set' }));

    expect(screen.getByLabelText('Rest Timer, 1:30 left')).toBeOnTheScreen();
  });

  it('schedules one notification for the end of rest', async () => {
    await startPushAndCompleteFirstSet();
    expect(await scheduledTimes()).toEqual([seconds(180)]);
    expect(Notifications.scheduleNotificationAsync).toHaveBeenLastCalledWith(
      expect.objectContaining({
        content: expect.objectContaining({ title: 'Rest is over', sound: 'default' }),
        trigger: expect.objectContaining({ type: 'date', channelId: 'rest-timer' }),
      }),
    );
    expect(Notifications.setNotificationChannelAsync).toHaveBeenCalledWith(
      'rest-timer',
      expect.objectContaining({ sound: 'default', vibrationPattern: expect.any(Array) }),
    );
  });

  it('moves by 15 seconds either way, rescheduling the notification', async () => {
    const db = await startPushAndCompleteFirstSet();

    await fireEvent.press(screen.getByRole('button', { name: 'Rest 15 seconds more' }));
    expect(screen.getByLabelText('Rest Timer, 3:15 left')).toBeOnTheScreen();
    expect(await scheduledTimes()).toEqual([seconds(195)]);

    await fireEvent.press(screen.getByRole('button', { name: 'Rest 15 seconds less' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Rest 15 seconds less' }));
    expect(screen.getByLabelText('Rest Timer, 2:45 left')).toBeOnTheScreen();
    expect(await scheduledTimes()).toEqual([seconds(165)]);
    expect(getActiveWorkout(db)?.restEndsAt).toEqual(seconds(165));
  });

  it('skips, cancelling the notification and showing the next Set', async () => {
    const db = await startPushAndCompleteFirstSet();

    await fireEvent.press(screen.getByRole('button', { name: 'Skip Rest' }));

    expect(screen.queryByLabelText(/^Rest Timer/)).toBeNull();
    expect(screen.getByText('Set 2 of 3')).toBeOnTheScreen();
    expect(getActiveWorkout(db)?.restEndsAt).toBeNull();
    expect(await scheduledTimes()).toEqual([]);
  });

  it('restarts on the next completed Set, keeping only one notification', async () => {
    await startPushAndCompleteFirstSet();
    await fireEvent.press(screen.getByRole('button', { name: 'Skip Rest' }));
    await atTime(seconds(30));

    await fireEvent.press(screen.getByRole('button', { name: 'Complete Set' }));

    expect(screen.getByLabelText('Rest Timer, 3:00 left')).toBeOnTheScreen();
    expect(await scheduledTimes()).toEqual([seconds(210)]);
  });

  it('ends by itself, leaving the next Set on screen', async () => {
    await startPushAndCompleteFirstSet();
    await act(async () => jest.advanceTimersByTime(180_000));

    expect(screen.queryByLabelText(/^Rest Timer/)).toBeNull();
    expect(screen.getByText('Set 2 of 3')).toBeOnTheScreen();
  });

  it('cancels the notification when the Workout is finished', async () => {
    const db = await startPushAndCompleteFirstSet();
    expect(await scheduledTimes()).toHaveLength(1);

    await fireEvent.press(screen.getByRole('button', { name: 'Finish' }));

    expect(getActiveWorkout(db)).toBeNull();
    expect(await scheduledTimes()).toEqual([]);
  });

  it('cancels the notification when the Workout is discarded', async () => {
    const db = await startPushAndCompleteFirstSet();
    expect(await scheduledTimes()).toHaveLength(1);

    await fireEvent.press(screen.getByRole('button', { name: 'Discard' }));
    const discard = jest.mocked(Alert.alert).mock.calls.at(-1)?.[2]?.find((b) => b.text === 'Discard');
    await act(async () => discard?.onPress?.());

    expect(getActiveWorkout(db)).toBeNull();
    expect(await scheduledTimes()).toEqual([]);
  });

  it('shows the countdown in the Active Workout bar', async () => {
    const db = await startPushAndCompleteFirstSet();
    await fireEvent.press(screen.getByRole('button', { name: 'Collapse' }));
    expect(screen).toHavePathname('/');

    expect(screen.getByRole('button', { name: /^Active Workout: Push/ })).toHaveTextContent(/Rest 3:00/);
    await act(async () => jest.advanceTimersByTime(180_000));
    expect(screen.getByRole('button', { name: /^Active Workout: Push/ })).not.toHaveTextContent(/Rest/);
    expect(getActiveWorkout(db)).not.toBeNull();
  });
});

describe('Rest Timer notification permission', () => {
  it('is asked for on the first Rest Timer, after the Android channel exists', async () => {
    jest.mocked(Notifications.getPermissionsAsync).mockResolvedValue({ granted: false, status: 'undetermined', canAskAgain: true } as never);
    await showPushWorkout();
    await scheduledTimes();
    expect(Notifications.requestPermissionsAsync).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByRole('button', { name: 'Complete Set' }));

    expect(await scheduledTimes()).toEqual([seconds(180)]);
    expect(Notifications.requestPermissionsAsync).toHaveBeenCalledTimes(1);
    expect(jest.mocked(Notifications.setNotificationChannelAsync).mock.invocationCallOrder[0]).toBeLessThan(
      jest.mocked(Notifications.requestPermissionsAsync).mock.invocationCallOrder[0],
    );
  });

  it('when denied, leaves the countdown working and is not asked again', async () => {
    jest.mocked(Notifications.getPermissionsAsync).mockResolvedValueOnce({ granted: false, status: 'undetermined', canAskAgain: true } as never);
    jest.mocked(Notifications.requestPermissionsAsync).mockResolvedValueOnce({ granted: false, status: 'denied', canAskAgain: true } as never);
    jest.mocked(Notifications.getPermissionsAsync).mockResolvedValue({ granted: false, status: 'denied', canAskAgain: true } as never);
    await startPushAndCompleteFirstSet();
    expect(await scheduledTimes()).toEqual([]);

    await fireEvent.press(screen.getByRole('button', { name: 'Skip Rest' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Complete Set' }));

    expect(screen.getByLabelText('Rest Timer, 3:00 left')).toBeOnTheScreen();
    expect(await scheduledTimes()).toEqual([]);
    expect(Notifications.requestPermissionsAsync).toHaveBeenCalledTimes(1);
  });
});

describe('Rest Timer exact alarms', () => {
  it('when allowed, schedules the notification to arrive on time', async () => {
    await startPushAndCompleteFirstSet();
    expect(await scheduledTimes()).toEqual([seconds(180)]);
    expect(Notifications.scheduleNotificationAsync).toHaveBeenLastCalledWith(
      expect.objectContaining({ trigger: expect.objectContaining({ delivery: 'alarmClock' }) }),
    );
  });

  it('when not allowed, still schedules the notification, best effort', async () => {
    jest.mocked(Notifications.getExactAlarmPermissionsAsync).mockResolvedValue({ granted: false, status: 'denied', canAskAgain: true, expires: 'never' } as never);
    await startPushAndCompleteFirstSet();
    expect(await scheduledTimes()).toEqual([seconds(180)]);
    expect(Notifications.scheduleNotificationAsync).toHaveBeenLastCalledWith(
      expect.objectContaining({ trigger: expect.objectContaining({ delivery: 'bestEffort' }) }),
    );
  });

  it('when the check fails, still schedules the notification, best effort', async () => {
    jest.mocked(Notifications.getExactAlarmPermissionsAsync).mockRejectedValue(new Error('unavailable'));
    await startPushAndCompleteFirstSet();
    expect(await scheduledTimes()).toEqual([seconds(180)]);
    expect(Notifications.scheduleNotificationAsync).toHaveBeenLastCalledWith(
      expect.objectContaining({ trigger: expect.objectContaining({ delivery: 'bestEffort' }) }),
    );
    expect(screen.getByLabelText('Rest Timer, 3:00 left')).toBeOnTheScreen();
  });
});

describe('Rest Timer on launch', () => {
  // The data is set up before the app renders, which starts fake timers at the real time.
  beforeEach(() => jest.useRealTimers());

  /** A Push Workout whose first Set was completed `secondsAgo` before the app was killed. */
  function restedBeforeKill(secondsAgo: number) {
    const db = createSeededTestDatabase();
    const id = startWorkout(db, { routineId: 'push', now: new Date() });
    const [set] = getWorkout(db, id).exercises[0].sets;
    updateSet(db, set.id, { load: 100 });
    // Half a second of slack so the time spent rendering doesn't tip the countdown into the next second.
    completeSet(db, set.id, new Date(Date.now() - secondsAgo * 1000 + 500));
    return db;
  }

  it('shows the countdown from the stored end time', async () => {
    const db = restedBeforeKill(60);
    await renderApp(db, '/active-workout');

    expect(screen.getByLabelText('Rest Timer, 2:00 left')).toBeOnTheScreen();
  });

  it('replaces a notification left from before with one at the stored end time', async () => {
    const db = restedBeforeKill(60);
    scheduled.set('rest-timer', new Date(0));
    await renderApp(db, '/');

    expect(await scheduledTimes()).toEqual([getActiveWorkout(db)?.restEndsAt]);
  });

  it('cancels a leftover notification when no rest is running', async () => {
    scheduled.set('rest-timer', new Date(Date.now() + 60_000));
    await renderApp(createSeededTestDatabase(), '/');

    expect(await scheduledTimes()).toEqual([]);
  });

  it('cancels a leftover notification when rest ended while the app was closed', async () => {
    const db = restedBeforeKill(200);
    scheduled.set('rest-timer', new Date(Date.now() + 60_000));
    await renderApp(db, '/');

    expect(await scheduledTimes()).toEqual([]);
  });
});

describe('Rest Timer after a JSON import', () => {
  beforeEach(() => jest.useRealTimers());

  /** A Workout in progress, resting until `restSeconds` from now. */
  function resting(db = createSeededTestDatabase(), restSeconds = 180) {
    const id = startWorkout(db, { routineId: 'push', now: new Date() });
    const [set] = getWorkout(db, id).exercises[0].sets;
    updateSet(db, set.id, { load: 100 });
    completeSet(db, set.id, new Date(Date.now() + (restSeconds - 180) * 1000));
    return db;
  }

  /** Imports `backup` from Settings, confirming the replacement. */
  async function importBackup(backup: ReturnType<typeof exportBackup>) {
    const uri = 'file:///cache/DocumentPicker/backup.json';
    const file = new File(uri);
    file.create();
    file.writeSync(JSON.stringify(backup));
    jest.mocked(DocumentPicker.getDocumentAsync).mockResolvedValueOnce({
      canceled: false,
      assets: [{ uri, name: 'backup.json', lastModified: 0 }],
    });
    await fireEvent.press(screen.getByRole('button', { name: 'Import backup' }));
    await act(async () => {});
    const replace = jest.mocked(Alert.alert).mock.lastCall?.[2]?.find((b) => b.text === 'Replace');
    await act(async () => replace?.onPress?.());
    expect(Alert.alert).toHaveBeenLastCalledWith('Backup imported', expect.any(String));
  }

  it('cancels the notification when the backup has no rest running', async () => {
    const db = resting();
    await renderApp(db, '/settings');
    expect(await scheduledTimes()).toHaveLength(1);

    await importBackup(exportBackup(createSeededTestDatabase(), new Date()));

    expect(getActiveWorkout(db)).toBeNull();
    expect(await scheduledTimes()).toEqual([]);
  });

  it("schedules the notification for the backup's rest end time", async () => {
    const db = resting();
    const other = resting(createSeededTestDatabase(), 90);
    await renderApp(db, '/settings');

    await importBackup(exportBackup(other, new Date()));

    const restEndsAt = getActiveWorkout(db)?.restEndsAt;
    expect(restEndsAt).toEqual(getActiveWorkout(other)?.restEndsAt);
    expect(await scheduledTimes()).toEqual([restEndsAt]);
  });
});
