import { act, fireEvent, screen } from 'expo-router/testing-library';
import { Alert } from 'react-native';

import type { Database } from '@/db/database';
import { listRoutines } from '@/db/routines';
import { updateSettings } from '@/db/settings';
import { createSeededTestDatabase } from '@/db/testing/test-database';
import { completeSet, finishWorkout, getActiveWorkout, getWorkout, startWorkout, updateSet } from '@/db/workouts';
import { renderApp } from '@/testing/render-app';

/** A finished Push Workout a week ago, with Bench Press logged at `weight` kg × `reps` for every Set. */
function loggedPushLastWeek(db: Database, weight: number, reps: number) {
  const startedAt = new Date(Date.now() - 7 * 24 * 3600 * 1000);
  const id = startWorkout(db, { routineId: 'push', now: startedAt });
  const bench = getWorkout(db, id).exercises[0];
  for (const set of bench.sets) {
    updateSet(db, set.id, { load: weight, reps });
    completeSet(db, set.id, startedAt);
  }
  finishWorkout(db, id, new Date(startedAt.getTime() + 3600 * 1000));
}

/** Taps a button on the last Alert shown. */
async function pressAlertButton(text: string) {
  const calls = jest.mocked(Alert.alert).mock.calls;
  const button = calls.at(-1)?.[2]?.find((b) => b.text === text);
  if (!button) throw new Error(`No Alert button "${text}"`);
  await act(async () => button.onPress?.());
}

beforeEach(() => {
  jest.spyOn(Alert, 'alert');
});

afterEach(() => {
  jest.restoreAllMocks();
});

/** Completes the Set on screen and skips the Rest Timer that starts, back to the next Set. */
async function completeSetAndSkipRest() {
  await fireEvent.press(screen.getByRole('button', { name: 'Complete Set' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Skip Rest' }));
}

function benchSets(db: Database) {
  return getActiveWorkout(db)!.exercises[0].sets;
}

describe('Starting a Workout', () => {
  it('lists Routines on the Workout tab and starts one named after it', async () => {
    const db = createSeededTestDatabase();
    await renderApp(db, '/workout');

    for (const routine of listRoutines(db)) {
      expect(screen.getByRole('button', { name: `Start ${routine.name}` })).toBeOnTheScreen();
    }
    await fireEvent.press(screen.getByRole('button', { name: 'Start Push' }));

    expect(screen).toHavePathname('/active-workout');
    expect(getActiveWorkout(db)?.name).toBe('Push');
    expect(screen.getByRole('header', { name: 'Bench Press (Barbell)' })).toBeOnTheScreen();
  });

  it('names an empty Workout by the time of day', async () => {
    const db = createSeededTestDatabase();
    await renderApp(db, '/workout');
    jest.setSystemTime(new Date(2026, 10, 9, 18, 30));

    await fireEvent.press(screen.getByRole('button', { name: 'Start empty Workout' }));

    expect(screen).toHavePathname('/active-workout');
    expect(getActiveWorkout(db)).toMatchObject({ name: 'Evening Workout', exercises: [] });
  });

  describe('when a Workout is already in progress', () => {
    it('offers to resume it', async () => {
      const db = createSeededTestDatabase();
      startWorkout(db, { routineId: 'legs', now: new Date() });
      await renderApp(db, '/workout');

      await fireEvent.press(screen.getByRole('button', { name: 'Start Push' }));
      await pressAlertButton('Resume');

      expect(screen).toHavePathname('/active-workout');
      expect(getActiveWorkout(db)?.name).toBe('Legs');
    });

    it('offers to discard it and start the new one', async () => {
      const db = createSeededTestDatabase();
      startWorkout(db, { routineId: 'legs', now: new Date() });
      await renderApp(db, '/workout');

      await fireEvent.press(screen.getByRole('button', { name: 'Start Push' }));
      await pressAlertButton('Discard Legs');

      expect(getActiveWorkout(db)?.name).toBe('Push');
      expect(screen.getByRole('header', { name: 'Bench Press (Barbell)' })).toBeOnTheScreen();
    });
  });
});

describe('Active Workout bar', () => {
  it.each(['/', '/workout', '/exercises', '/settings'])('shows the name and clock on %s, and expands and collapses', async (url) => {
    const db = createSeededTestDatabase();
    startWorkout(db, { routineId: 'push', now: new Date(Date.now() - 65_000) });
    await renderApp(db, url);

    const bar = screen.getByRole('button', { name: /^Active Workout: Push/ });
    expect(bar).toHaveTextContent(/Push.*1:05/);

    await fireEvent.press(bar);
    expect(screen).toHavePathname('/active-workout');

    await fireEvent.press(screen.getByRole('button', { name: 'Collapse' }));
    expect(screen).toHavePathname(url);
    expect(screen.getByRole('button', { name: /^Active Workout: Push/ })).toBeOnTheScreen();
  });

  it('is hidden when no Workout is in progress', async () => {
    await renderApp(createSeededTestDatabase(), '/');
    expect(screen.queryByRole('button', { name: /^Active Workout/ })).toBeNull();
  });

  it('restores the Active Workout after an app restart', async () => {
    const db = createSeededTestDatabase();
    loggedPushLastWeek(db, 100, 5);
    // Logged before the app was killed: everything about the Active Workout lives in the database.
    const id = startWorkout(db, { routineId: 'push', now: new Date() });
    completeSet(db, getWorkout(db, id).exercises[0].sets[0].id, new Date());

    await renderApp(db, '/');
    await fireEvent.press(screen.getByRole('button', { name: /^Active Workout: Push/ }));

    await fireEvent.press(screen.getByRole('button', { name: 'Skip Rest' }));
    expect(screen.getByRole('tab', { name: 'Bench Press (Barbell), 1 of 3 Sets done' })).toBeOnTheScreen();
    expect(screen.getByText('Set 2 of 3')).toBeOnTheScreen();
  });
});

describe('Finishing and discarding', () => {
  it('finishes the Workout, dropping incomplete Sets', async () => {
    const db = createSeededTestDatabase();
    loggedPushLastWeek(db, 100, 5);
    await renderApp(db, '/workout');
    await fireEvent.press(screen.getByRole('button', { name: 'Start Push' }));
    const id = getActiveWorkout(db)!.id;
    await fireEvent.press(screen.getByRole('button', { name: 'Complete Set' }));

    await fireEvent.press(screen.getByRole('button', { name: 'Finish' }));

    expect(getActiveWorkout(db)).toBeNull();
    const finished = getWorkout(db, id);
    expect(finished.finishedAt).not.toBeNull();
    expect(finished.exercises.map((e) => [e.exercise.name, e.sets.length])).toEqual([['Bench Press (Barbell)', 1]]);
    expect(screen).toHavePathname(`/workout-summary/${id}`);
    await fireEvent.press(screen.getByRole('button', { name: 'Done' }));
    expect(screen).toHavePathname('/workout');
    expect(screen.queryByRole('button', { name: /^Active Workout/ })).toBeNull();
  });

  it('explains finishing with nothing logged and offers to discard instead', async () => {
    const alert = jest.spyOn(Alert, 'alert');
    const db = createSeededTestDatabase();
    await renderApp(db, '/workout');
    await fireEvent.press(screen.getByRole('button', { name: 'Start Push' }));

    await fireEvent.press(screen.getByRole('button', { name: 'Finish' }));

    expect(alert).toHaveBeenLastCalledWith('Nothing logged yet', expect.stringContaining('Complete at least one Set'), expect.anything());
    expect(getActiveWorkout(db)).not.toBeNull();
    await pressAlertButton('Discard Workout');
    expect(getActiveWorkout(db)).toBeNull();
    expect(screen).toHavePathname('/workout');
  });

  it('asks before discarding', async () => {
    const db = createSeededTestDatabase();
    await renderApp(db, '/workout');
    await fireEvent.press(screen.getByRole('button', { name: 'Start Push' }));

    await fireEvent.press(screen.getByRole('button', { name: 'Discard' }));
    await pressAlertButton('Keep logging');
    expect(getActiveWorkout(db)).not.toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Discard' }));
    await pressAlertButton('Discard');
    expect(getActiveWorkout(db)).toBeNull();
    expect(screen).toHavePathname('/workout');
  });
});

describe('Logging Sets', () => {
  it('shows Previous and the Placeholder, and ✓ on an untouched Set logs the Placeholder', async () => {
    const db = createSeededTestDatabase();
    loggedPushLastWeek(db, 100, 5);
    await renderApp(db, '/workout');
    await fireEvent.press(screen.getByRole('button', { name: 'Start Push' }));

    expect(screen.getByText('Set 1 of 3')).toBeOnTheScreen();
    expect(screen.getByText('Previous: 100 kg × 5')).toBeOnTheScreen();
    expect(screen.getByLabelText('Weight')).toHaveProp('placeholder', '100');
    expect(screen.getByLabelText('Reps')).toHaveProp('placeholder', '5');

    await completeSetAndSkipRest();

    expect(benchSets(db)[0]).toMatchObject({ loadValue: 100, loadUnit: 'kg', reps: 5 });
    expect(benchSets(db)[0].completedAt).not.toBeNull();
    expect(screen.getByText('Set 2 of 3')).toBeOnTheScreen();
  });

  it('stores a typed weight in the Display Unit, and an untouched one in its original unit', async () => {
    const db = createSeededTestDatabase();
    loggedPushLastWeek(db, 100, 5);
    updateSettings(db, { displayUnit: 'lb' });
    await renderApp(db, '/workout');
    await fireEvent.press(screen.getByRole('button', { name: 'Start Push' }));

    expect(screen.getByText('Previous: 220 lb × 5')).toBeOnTheScreen();
    expect(screen.getByLabelText('Weight')).toHaveProp('placeholder', '220');

    await fireEvent.changeText(screen.getByLabelText('Weight'), '225');
    await completeSetAndSkipRest();
    await completeSetAndSkipRest();

    expect(benchSets(db)[0]).toMatchObject({ loadValue: 225, loadUnit: 'lb', reps: 5 });
    expect(benchSets(db)[1]).toMatchObject({ loadValue: 100, loadUnit: 'kg', reps: 5 });
  });

  it('steps a weight from its Placeholder', async () => {
    const db = createSeededTestDatabase();
    loggedPushLastWeek(db, 100, 5);
    await renderApp(db, '/workout');
    await fireEvent.press(screen.getByRole('button', { name: 'Start Push' }));

    await fireEvent.press(screen.getByRole('button', { name: 'Increase Weight' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Decrease Reps' }));

    expect(screen.getByLabelText('Weight')).toHaveProp('value', '102.5');
    expect(benchSets(db)[0]).toMatchObject({ loadValue: 102.5, loadUnit: 'kg', reps: 4, completedAt: null });
  });

  it('steps an entered weight in its own unit, without converting or rounding it', async () => {
    const db = createSeededTestDatabase();
    updateSettings(db, { displayUnit: 'lb' });
    const id = startWorkout(db, { routineId: 'push', now: new Date() });
    updateSet(db, getWorkout(db, id).exercises[0].sets[0].id, { load: 225, reps: 5 });
    updateSettings(db, { displayUnit: 'kg' });
    await renderApp(db, '/active-workout');

    expect(screen.getByLabelText('Weight')).toHaveProp('placeholder', '102');
    await fireEvent.press(screen.getByRole('button', { name: 'Increase Weight' }));

    expect(benchSets(db)[0]).toMatchObject({ loadValue: 230, loadUnit: 'lb' });
    expect(screen.getByLabelText('Weight')).toHaveProp('value', '104.5');
  });

  it('steps a weight from a Placeholder in another unit by that unit’s step', async () => {
    const db = createSeededTestDatabase();
    loggedPushLastWeek(db, 100, 5);
    updateSettings(db, { displayUnit: 'lb' });
    await renderApp(db, '/workout');
    await fireEvent.press(screen.getByRole('button', { name: 'Start Push' }));

    await fireEvent.press(screen.getByRole('button', { name: 'Increase Weight' }));

    expect(benchSets(db)[0]).toMatchObject({ loadValue: 102.5, loadUnit: 'kg' });
  });

  it('shows a message instead of completing a Set with a missing value and no Placeholder', async () => {
    const alert = jest.spyOn(Alert, 'alert');
    const db = createSeededTestDatabase();
    await renderApp(db, '/workout');
    await fireEvent.press(screen.getByRole('button', { name: 'Start Push' }));

    await fireEvent.press(screen.getByRole('button', { name: 'Complete Set' }));

    expect(alert).toHaveBeenCalledWith("Can't do that", 'Fill in this Set before completing it.');
    expect(benchSets(db)[0].completedAt).toBeNull();
    expect(screen.getByText('Set 1 of 3')).toBeOnTheScreen();
  });

  it('un-completes, adds, removes and flags Sets as Warm-up Sets', async () => {
    const db = createSeededTestDatabase();
    loggedPushLastWeek(db, 100, 5);
    await renderApp(db, '/workout');
    await fireEvent.press(screen.getByRole('button', { name: 'Start Push' }));

    await fireEvent.press(screen.getByRole('switch', { name: 'Warm-up Set' }));
    expect(benchSets(db)[0].isWarmUp).toBe(true);
    expect(screen.getByText('Warm-up Set')).toBeOnTheScreen();

    await completeSetAndSkipRest();
    await fireEvent.press(screen.getByRole('button', { name: 'Warm-up Set 1, done' }));
    expect(screen.getByText('✓ Logged')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Undo ✓' }));
    expect(benchSets(db)[0].completedAt).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Add Set' }));
    expect(benchSets(db)).toHaveLength(4);
    expect(screen.getByText('Set 3 of 3')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Remove Set' }));
    expect(benchSets(db)).toHaveLength(3);
  });

  it('removes an incomplete Set at once, and a completed one only after confirmation', async () => {
    const db = createSeededTestDatabase();
    loggedPushLastWeek(db, 100, 5);
    await renderApp(db, '/workout');
    await fireEvent.press(screen.getByRole('button', { name: 'Start Push' }));

    await completeSetAndSkipRest();
    await fireEvent.press(screen.getByRole('button', { name: 'Set 1, done' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Remove Set' }));
    expect(Alert.alert).toHaveBeenLastCalledWith('Remove this Set?', expect.any(String), expect.any(Array));
    await pressAlertButton('Cancel');
    expect(benchSets(db)).toHaveLength(3);

    await fireEvent.press(screen.getByRole('button', { name: 'Remove Set' }));
    await pressAlertButton('Remove Set');
    expect(benchSets(db)).toHaveLength(2);
    expect(benchSets(db).every((set) => set.completedAt === null)).toBe(true);
  });

  it('numbers Sets among the Sets that are not Warm-up Sets, as the Workout detail does', async () => {
    const db = createSeededTestDatabase();
    loggedPushLastWeek(db, 100, 5);
    await renderApp(db, '/workout');
    await fireEvent.press(screen.getByRole('button', { name: 'Start Push' }));

    await fireEvent.press(screen.getByRole('switch', { name: 'Warm-up Set' }));
    expect(screen.getByText('Warm-up Set')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Set 1' }));
    expect(screen.getByText('Set 1 of 2')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Set 2' }));
    expect(screen.getByText('Set 2 of 2')).toBeOnTheScreen();
  });

  it('moves between Sets and Exercises', async () => {
    const db = createSeededTestDatabase();
    loggedPushLastWeek(db, 100, 5);
    await renderApp(db, '/workout');
    await fireEvent.press(screen.getByRole('button', { name: 'Start Push' }));

    await fireEvent.press(screen.getByRole('button', { name: 'Set 3' }));
    expect(screen.getByText('Set 3 of 3')).toBeOnTheScreen();

    // Completing moves to the next Set still to do: Set 1, then Set 2.
    await completeSetAndSkipRest();
    expect(screen.getByText('Set 1 of 3')).toBeOnTheScreen();
    await completeSetAndSkipRest();
    expect(screen.getByText('Set 2 of 3')).toBeOnTheScreen();
    await completeSetAndSkipRest();
    expect(screen.getByText('All Sets done')).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: 'Bench Press (Barbell), 3 of 3 Sets done' })).toBeSelected();

    await fireEvent.press(screen.getByRole('button', { name: 'Next Exercise →' }));
    expect(screen.getByRole('header', { name: 'Overhead Press (Barbell)' })).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('tab', { name: /^Bench Press/ }));
    expect(screen.getByText('All Sets done')).toBeOnTheScreen();
  });
});
