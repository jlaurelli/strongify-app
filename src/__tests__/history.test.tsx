import { router } from 'expo-router';
import { act, fireEvent, screen, within } from 'expo-router/testing-library';
import * as Notifications from 'expo-notifications';
import { Alert } from 'react-native';

import type { Database } from '@/db/database';
import { createSeededTestDatabase } from '@/db/testing/test-database';
import { completeSet, findWorkout, getActiveWorkout, getWorkout, listWorkouts, logPastWorkout, saveWorkoutEdits, updateSet } from '@/db/workouts';
import { renderApp } from '@/testing/render-app';

beforeEach(() => {
  jest.spyOn(Alert, 'alert');
  jest.mocked(Notifications.scheduleNotificationAsync).mockClear();
});

afterEach(() => {
  jest.restoreAllMocks();
});

/** Taps a button on the last Alert shown. */
async function pressAlertButton(text: string) {
  const calls = jest.mocked(Alert.alert).mock.calls;
  const button = calls.at(-1)?.[2]?.find((b) => b.text === text);
  if (!button) throw new Error(`No Alert button "${text}"`);
  await act(async () => button.onPress?.());
}

/**
 * Logs a finished Push Workout on a day of March 2026, 18:00 for `minutes`, every Set at
 * `weight` kg × 5 except Bench Press's first Set, which can be heavier. Returns its id.
 */
function logPush(
  db: Database,
  day: number,
  { weight = 100, benchTop = weight, minutes = 65 }: { weight?: number; benchTop?: number; minutes?: number } = {},
): string {
  const startedAt = new Date(2026, 2, day, 18, 0);
  const id = logPastWorkout(db, { routineId: 'push', startedAt, finishedAt: new Date(startedAt.getTime() + minutes * 60_000) });
  getWorkout(db, id).exercises.forEach(({ sets }, e) =>
    sets.forEach((set, s) => {
      updateSet(db, set.id, { load: e === 0 && s === 0 ? benchTop : weight, reps: 5 });
      completeSet(db, set.id, startedAt);
    }),
  );
  saveWorkoutEdits(db, id);
  return id;
}

describe('History', () => {
  it('points to the Workout tab when there are no Workouts', async () => {
    await renderApp(createSeededTestDatabase());

    expect(screen.getByText(/No Workouts yet/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Go to the Workout tab' }));

    expect(screen).toHavePathname('/workout');
  });

  it('lists finished Workouts newest first with date, duration, Exercises, Set count and Personal Records', async () => {
    const db = createSeededTestDatabase();
    const older = logPush(db, 3, { minutes: 45 });
    const newer = logPush(db, 5, { benchTop: 105 });
    const unchanged = logPush(db, 7);

    await renderApp(db);

    const rows = screen.getAllByRole('button', { name: /^Push, / });
    expect(rows.map((row) => row.props.accessibilityLabel)).toEqual([
      'Push, Sat, Mar 7, 2026',
      'Push, Thu, Mar 5, 2026',
      'Push, Tue, Mar 3, 2026',
    ]);
    const row = within(screen.getByTestId(`workout-${newer}`));
    expect(row.getByText('Thu, Mar 5, 2026 · 1 h 5 min')).toBeOnTheScreen();
    expect(
      row.getByText(
        'Bench Press (Barbell), Overhead Press (Barbell), Incline Bench Press (Dumbbell), Lateral Raise (Dumbbell), Triceps Pushdown (Cable)',
      ),
    ).toBeOnTheScreen();
    expect(row.getByText('15 Sets')).toBeOnTheScreen();
    expect(row.getByText('🏆 2 Personal Records')).toBeOnTheScreen();
    expect(within(screen.getByTestId(`workout-${older}`)).getByText(/45 min$/)).toBeOnTheScreen();
    expect(within(screen.getByTestId(`workout-${unchanged}`)).queryByText(/🏆/)).toBeNull();
  });
});

describe('Leaving the editor without Done', () => {
  it('saves the edits when going back, dropping a Set left incomplete', async () => {
    const db = createSeededTestDatabase();
    const id = logPush(db, 5);
    await renderApp(db, `/workouts/${id}`);
    await fireEvent.press(screen.getByRole('button', { name: 'Edit Workout' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Add Set' }));
    expect(getWorkout(db, id).exercises[0].sets).toHaveLength(4);

    await act(async () => router.back());

    expect(screen).toHavePathname(`/workouts/${id}`);
    expect(getWorkout(db, id).exercises[0].sets).toHaveLength(3);
  });

  it('offers to keep editing or delete a past Workout with nothing completed', async () => {
    const db = createSeededTestDatabase();
    const id = logPastWorkout(db, { startedAt: new Date(2026, 2, 1, 7), finishedAt: new Date(2026, 2, 1, 8), routineId: 'push' });
    await renderApp(db, '/');
    await act(async () => router.push(`/workouts/${id}/edit`));

    await act(async () => router.back());
    expect(Alert.alert).toHaveBeenLastCalledWith('Nothing logged', expect.any(String), expect.any(Array));
    await pressAlertButton('Keep editing');
    expect(screen).toHavePathname(`/workouts/${id}/edit`);

    await act(async () => router.back());
    await pressAlertButton('Delete Workout');
    expect(findWorkout(db, id)).toBeNull();
    expect(screen).toHavePathname('/');
  });
});

describe('Editing a finished Workout', () => {
  it('changes and adds Sets without starting a Rest Timer or notification', async () => {
    const db = createSeededTestDatabase();
    const id = logPush(db, 5);
    await renderApp(db, `/workouts/${id}`);

    await fireEvent.press(screen.getByRole('button', { name: 'Edit Workout' }));
    expect(screen).toHavePathname(`/workouts/${id}/edit`);
    await fireEvent.press(screen.getByRole('button', { name: 'Set 1, done' }));
    await fireEvent.changeText(screen.getByLabelText('Weight'), '110');
    await fireEvent.press(screen.getByRole('button', { name: 'Add Set' }));
    await fireEvent.changeText(screen.getByLabelText('Weight'), '90');
    await fireEvent.changeText(screen.getByLabelText('Reps'), '8');
    await fireEvent.press(screen.getByRole('button', { name: 'Complete Set' }));

    expect(screen.queryByRole('button', { name: 'Skip Rest' })).toBeNull();
    expect(getWorkout(db, id).restEndsAt).toBeNull();
    expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByRole('button', { name: 'Done editing' }));

    expect(screen).toHavePathname(`/workouts/${id}`);
    const bench = within(screen.getByTestId('workout-exercise-0'));
    expect(bench.getAllByText(/ × \d+$/).map((t) => t.props.children)).toEqual([
      '110 kg × 5',
      '100 kg × 5',
      '100 kg × 5',
      '90 kg × 8',
    ]);
    expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  it('renames the Workout, writes notes and adds an Exercise', async () => {
    const db = createSeededTestDatabase();
    const id = logPush(db, 5);
    await renderApp(db, `/workouts/${id}/edit`);

    await fireEvent.press(screen.getByRole('button', { name: 'Rename Push or add notes' }));
    await fireEvent.changeText(screen.getByLabelText('Workout name'), 'Heavy Push');
    await fireEvent.changeText(screen.getByLabelText('Workout notes'), 'Felt strong');
    await fireEvent.press(screen.getByRole('button', { name: 'Done' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Add Exercise' }));
    // The Exercises tab is mounted too, with its own search: pick from the open panel.
    const sheet = within(screen.getByTestId('sheet'));
    await fireEvent.changeText(sheet.getByLabelText('Search Exercises'), 'plank');
    await fireEvent.press(sheet.getByRole('button', { name: 'Plank' }));
    await fireEvent.changeText(screen.getByLabelText('Duration'), '60');
    await fireEvent.press(screen.getByRole('button', { name: 'Complete Set' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Done editing' }));

    const workout = getWorkout(db, id);
    expect(workout).toMatchObject({ name: 'Heavy Push', notes: 'Felt strong', restEndsAt: null });
    expect(workout.exercises.at(-1)).toMatchObject({ exercise: { name: 'Plank' }, sets: [{ durationSeconds: 60 }] });
    expect(within(screen.getByTestId('workout-exercise-5')).getByText('1:00')).toBeOnTheScreen();
  });

  /** Opens the date and times panel and types into it. */
  async function typeTimes({ date, start, end }: { date?: string; start?: string; end?: string }) {
    await fireEvent.press(screen.getByRole('button', { name: 'Change date and times' }));
    const sheet = within(screen.getByTestId('sheet'));
    if (date !== undefined) await fireEvent.changeText(sheet.getByLabelText('Date'), date);
    if (start !== undefined) await fireEvent.changeText(sheet.getByLabelText('Start time'), start);
    if (end !== undefined) await fireEvent.changeText(sheet.getByLabelText('End time'), end);
    await fireEvent.press(sheet.getByRole('button', { name: 'Done' }));
  }

  it('changes the date and times', async () => {
    const db = createSeededTestDatabase();
    const id = logPush(db, 5);
    await renderApp(db, `/workouts/${id}/edit`);

    await typeTimes({ date: '2026-03-04', start: '17:30', end: '18:45' });

    expect(getWorkout(db, id)).toMatchObject({ startedAt: new Date(2026, 2, 4, 17, 30), finishedAt: new Date(2026, 2, 4, 18, 45) });
    expect(screen.queryByTestId('sheet')).toBeNull();
    expect(screen.getByText('Wed, Mar 4, 2026')).toBeOnTheScreen();
  });

  it('refuses an end before the start with a message, keeping the times', async () => {
    const db = createSeededTestDatabase();
    const id = logPush(db, 5);
    await renderApp(db, `/workouts/${id}/edit`);

    await typeTimes({ start: '18:00', end: '17:00' });

    expect(Alert.alert).toHaveBeenLastCalledWith("Can't do that", 'A Workout must end after it starts.');
    expect(getWorkout(db, id)).toMatchObject({ startedAt: new Date(2026, 2, 5, 18, 0), finishedAt: new Date(2026, 2, 5, 19, 5) });
    expect(screen.getByTestId('sheet')).toBeOnTheScreen();
  });

  it('refuses a date or time that is not real, keeping the times', async () => {
    const db = createSeededTestDatabase();
    const id = logPush(db, 5);
    await renderApp(db, `/workouts/${id}/edit`);

    await typeTimes({ date: '2026-02-30', start: '25:00' });

    expect(Alert.alert).toHaveBeenLastCalledWith(
      'Check the date and times',
      'Write the date as YYYY-MM-DD and times as HH:MM, such as 2026-03-05 and 18:30.',
    );
    expect(getWorkout(db, id).startedAt).toEqual(new Date(2026, 2, 5, 18, 0));
  });

  it('removes a completed Set only after confirmation', async () => {
    const db = createSeededTestDatabase();
    const id = logPush(db, 5);
    await renderApp(db, `/workouts/${id}/edit`);

    await fireEvent.press(screen.getByRole('button', { name: 'Set 1, done' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Remove Set' }));
    expect(getWorkout(db, id).exercises[0].sets).toHaveLength(3);

    await pressAlertButton('Remove Set');
    expect(getWorkout(db, id).exercises[0].sets).toHaveLength(2);
  });

  it('dates a Set completed while editing within the Workout, not today', async () => {
    const db = createSeededTestDatabase();
    const id = logPush(db, 5);
    await renderApp(db, `/workouts/${id}/edit`);

    await fireEvent.press(screen.getByRole('button', { name: 'Add Set' }));
    await fireEvent.changeText(screen.getByLabelText('Weight'), '90');
    await fireEvent.changeText(screen.getByLabelText('Reps'), '8');
    await fireEvent.press(screen.getByRole('button', { name: 'Complete Set' }));

    expect(getWorkout(db, id).exercises[0].sets[3].completedAt).toEqual(new Date(2026, 2, 5, 19, 5));
  });

  it('drops Sets left incomplete when done', async () => {
    const db = createSeededTestDatabase();
    const id = logPush(db, 5);
    await renderApp(db, `/workouts/${id}/edit`);

    await fireEvent.press(screen.getByRole('button', { name: 'Add Set' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Done editing' }));

    expect(getWorkout(db, id).exercises[0].sets).toHaveLength(3);
  });
});

describe('Logging a past Workout', () => {
  async function fillForm({ date, start, end }: { date: string; start: string; end: string }) {
    await fireEvent.changeText(screen.getByLabelText('Date'), date);
    await fireEvent.changeText(screen.getByLabelText('Start time'), start);
    await fireEvent.changeText(screen.getByLabelText('End time'), end);
  }

  it('creates a Workout at the chosen date and times from a Routine, then fills it in with the editor', async () => {
    const db = createSeededTestDatabase();
    const app = await renderApp(db);

    await fireEvent.press(screen.getByRole('button', { name: 'Log past Workout' }));
    expect(screen).toHavePathname('/workouts/new');
    await fireEvent.press(screen.getByRole('radio', { name: 'Push' }));
    await fillForm({ date: '2026-03-01', start: '7:00', end: '08:10' });
    await fireEvent.press(screen.getByRole('button', { name: 'Log Workout' }));

    // Nothing is completed yet, so History doesn't list it; the editor opens it by id.
    expect(listWorkouts(db)).toEqual([]);
    const [, , id] = app.getPathname().split('/');
    const workout = getWorkout(db, id);
    expect(workout).toMatchObject({
      name: 'Push',
      routineId: 'push',
      startedAt: new Date(2026, 2, 1, 7, 0),
      finishedAt: new Date(2026, 2, 1, 8, 10),
    });
    expect(screen).toHavePathname(`/workouts/${workout.id}/edit`);

    await fireEvent.changeText(screen.getByLabelText('Weight'), '80');
    await fireEvent.changeText(screen.getByLabelText('Reps'), '6');
    await fireEvent.press(screen.getByRole('button', { name: 'Complete Set' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Done editing' }));

    expect(screen).toHavePathname(`/workouts/${workout.id}`);
    expect(within(screen.getByTestId('workout-exercise-0')).getByText('80 kg × 6')).toBeOnTheScreen();
    expect(getWorkout(db, workout.id).exercises).toHaveLength(1);
    expect(listWorkouts(db).map((w) => w.id)).toEqual([workout.id]);
    expect(getActiveWorkout(db)).toBeNull();
    expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  it('refuses an end before the start without creating anything', async () => {
    const db = createSeededTestDatabase();
    await renderApp(db, '/workouts/new');

    await fillForm({ date: '2026-03-01', start: '09:00', end: '08:00' });
    await fireEvent.press(screen.getByRole('button', { name: 'Log Workout' }));

    expect(Alert.alert).toHaveBeenLastCalledWith("Can't do that", 'A Workout must end after it starts.');
    expect(listWorkouts(db)).toEqual([]);
    expect(screen).toHavePathname('/workouts/new');
  });

  it('offers to delete a past Workout left with nothing logged', async () => {
    const db = createSeededTestDatabase();
    await renderApp(db, '/workouts/new');

    await fillForm({ date: '2026-03-01', start: '07:00', end: '08:00' });
    await fireEvent.press(screen.getByRole('button', { name: 'Log Workout' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Done editing' }));
    await pressAlertButton('Delete Workout');

    expect(listWorkouts(db)).toEqual([]);
    expect(screen).toHavePathname('/');
  });
});

describe('Workout detail', () => {
  it('opens from History and shows every Exercise and Set as logged', async () => {
    const db = createSeededTestDatabase();
    const id = logPush(db, 5, { benchTop: 105 });
    await renderApp(db);

    await fireEvent.press(screen.getByRole('button', { name: 'Push, Thu, Mar 5, 2026' }));

    expect(screen).toHavePathname(`/workouts/${id}`);
    const bench = within(screen.getByTestId('workout-exercise-0'));
    expect(bench.getByRole('header', { name: 'Bench Press (Barbell)' })).toBeOnTheScreen();
    expect(bench.getAllByText(/× 5$/).map((t) => t.props.children)).toEqual(['105 kg × 5', '100 kg × 5', '100 kg × 5']);
    expect(screen.getByRole('header', { name: 'Triceps Pushdown (Cable)' })).toBeOnTheScreen();
    expect(screen.getByText('Thu, Mar 5, 2026 · 6:00 PM – 7:05 PM · 1 h 5 min')).toBeOnTheScreen();
  });

  it('shows weights in the Display Unit without changing what was logged', async () => {
    const db = createSeededTestDatabase();
    const id = logPush(db, 5);
    await renderApp(db, '/settings');

    await fireEvent.press(screen.getByRole('radio', { name: 'lb' }));
    await act(() => router.push(`/workouts/${id}`));

    const bench = within(screen.getByTestId('workout-exercise-0'));
    expect(bench.getAllByText('220 lb × 5')).toHaveLength(3);
    expect(getWorkout(db, id).exercises[0].sets[0]).toMatchObject({ loadValue: 100, loadUnit: 'kg', reps: 5 });
  });

  it('deletes the Workout only after confirmation, then returns to History', async () => {
    const db = createSeededTestDatabase();
    const id = logPush(db, 5);
    await renderApp(db);
    await fireEvent.press(screen.getByRole('button', { name: 'Push, Thu, Mar 5, 2026' }));

    await fireEvent.press(screen.getByRole('button', { name: 'Delete Workout' }));
    expect(Alert.alert).toHaveBeenLastCalledWith('Delete Push?', expect.any(String), expect.any(Array));
    await pressAlertButton('Keep');
    expect(listWorkouts(db)).toHaveLength(1);

    await fireEvent.press(screen.getByRole('button', { name: 'Delete Workout' }));
    await pressAlertButton('Delete');

    expect(findWorkout(db, id)).toBeNull();
    expect(screen).toHavePathname('/');
    expect(screen.getByText(/No Workouts yet/)).toBeOnTheScreen();
  });

  it('says so when the Workout no longer exists', async () => {
    await renderApp(createSeededTestDatabase(), '/workouts/missing');

    expect(screen.getByText('That Workout no longer exists.')).toBeOnTheScreen();
  });
});
