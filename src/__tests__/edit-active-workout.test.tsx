import { act, fireEvent, screen } from 'expo-router/testing-library';
import { Alert } from 'react-native';

import type { Database } from '@/db/database';
import { removeExercise } from '@/db/exercises';
import { createSeededTestDatabase } from '@/db/testing/test-database';
import {
  addExerciseToWorkout,
  completeSet,
  getActiveWorkout,
  getWorkout,
  logPastWorkout,
  startWorkout,
  updateSet,
} from '@/db/workouts';
import { renderApp } from '@/testing/render-app';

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

function exerciseNames(db: Database) {
  return getActiveWorkout(db)!.exercises.map((e) => e.exercise.name);
}

/** Renders the Active Workout of a Push Workout already in progress, optionally with Bench Press's first Set logged (and its Rest skipped). */
async function pushInProgress({ benchSetLogged = false } = {}) {
  const db = createSeededTestDatabase();
  const id = startWorkout(db, { routineId: 'push', now: new Date() });
  if (benchSetLogged) {
    const first = getWorkout(db, id).exercises[0].sets[0];
    updateSet(db, first.id, { load: 100, reps: 5 });
    completeSet(db, first.id, new Date());
  }
  await renderApp(db, '/active-workout');
  // Completing a Set starts the Rest Timer, which covers the screen.
  if (benchSetLogged) await fireEvent.press(screen.getByRole('button', { name: 'Skip Rest' }));
  return db;
}

describe('Adding an Exercise', () => {
  it('adds a picked Exercise to the end and shows it', async () => {
    const db = createSeededTestDatabase();
    startWorkout(db, { now: new Date() });
    await renderApp(db, '/active-workout');

    await fireEvent.press(screen.getByRole('button', { name: 'Add Exercise' }));
    await fireEvent.changeText(screen.getByLabelText('Search Exercises'), 'plank');
    await fireEvent.press(screen.getByRole('button', { name: 'Plank' }));

    expect(exerciseNames(db)).toEqual(['Plank']);
    expect(screen.getByRole('header', { name: 'Plank' })).toBeOnTheScreen();
    expect(screen.queryByLabelText('Search Exercises')).toBeNull();
  });

  it('hides Archived Exercises from the picker', async () => {
    const db = createSeededTestDatabase();
    const past = logPastWorkout(db, { startedAt: new Date(2026, 0, 1, 9), finishedAt: new Date(2026, 0, 1, 10) });
    addExerciseToWorkout(db, past, 'side-plank');
    expect(removeExercise(db, 'side-plank')).toBe('archived');
    startWorkout(db, { now: new Date() });
    await renderApp(db, '/active-workout');

    await fireEvent.press(screen.getByRole('button', { name: 'Add Exercise' }));
    await fireEvent.changeText(screen.getByLabelText('Search Exercises'), 'plank');

    expect(screen.getByRole('button', { name: 'Plank' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Side Plank' })).toBeNull();
  });

  it('selects the added Exercise in a Workout that already has some', async () => {
    const db = await pushInProgress();

    await fireEvent.press(screen.getByRole('button', { name: 'Add Exercise' }));
    await fireEvent.changeText(screen.getByLabelText('Search Exercises'), 'plank');
    await fireEvent.press(screen.getByRole('button', { name: 'Plank' }));

    expect(exerciseNames(db).at(-1)).toBe('Plank');
    expect(screen.getByRole('tab', { name: 'Plank, 0 of 1 Sets done' })).toBeSelected();
  });
});

const PUSH = [
  'Bench Press (Barbell)',
  'Overhead Press (Barbell)',
  'Incline Bench Press (Dumbbell)',
  'Lateral Raise (Dumbbell)',
  'Triceps Pushdown (Cable)',
];

/** Switches to an Exercise by its chip and opens its menu. */
async function openExerciseMenu(name: string) {
  await fireEvent.press(screen.getByRole('tab', { name: new RegExp(`^${name.replace(/[()]/g, '\\$&')},`) }));
  await fireEvent.press(screen.getByRole('button', { name: `Edit ${name}` }));
}

describe('Removing an Exercise', () => {
  it('removes it after confirmation and shows the one that took its place', async () => {
    const db = await pushInProgress();

    await openExerciseMenu('Overhead Press (Barbell)');
    await fireEvent.press(screen.getByRole('button', { name: 'Remove Exercise' }));
    await pressAlertButton('Remove');

    expect(exerciseNames(db)).toEqual(PUSH.filter((name) => name !== 'Overhead Press (Barbell)'));
    expect(screen.queryByRole('tab', { name: /^Overhead Press/ })).toBeNull();
    expect(screen.getByRole('header', { name: 'Incline Bench Press (Dumbbell)' })).toBeOnTheScreen();
  });

  it('keeps it when the confirmation is cancelled', async () => {
    const db = await pushInProgress();

    await openExerciseMenu('Overhead Press (Barbell)');
    await fireEvent.press(screen.getByRole('button', { name: 'Remove Exercise' }));
    await pressAlertButton('Keep');

    expect(exerciseNames(db)).toEqual(PUSH);
  });
});

describe('Reordering Exercises', () => {
  it('moves an Exercise earlier and later, keeping it shown', async () => {
    const db = await pushInProgress();

    await openExerciseMenu('Overhead Press (Barbell)');
    await fireEvent.press(screen.getByRole('button', { name: 'Move earlier' }));
    expect(exerciseNames(db).slice(0, 2)).toEqual(['Overhead Press (Barbell)', 'Bench Press (Barbell)']);

    await fireEvent.press(screen.getByRole('button', { name: 'Move later' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Move later' }));
    expect(exerciseNames(db).slice(0, 3)).toEqual([
      'Bench Press (Barbell)',
      'Incline Bench Press (Dumbbell)',
      'Overhead Press (Barbell)',
    ]);

    await fireEvent.press(screen.getByRole('button', { name: 'Done' }));
    const chips = screen.getAllByRole('tab').map((chip) => chip.props.accessibilityLabel.split(',')[0]);
    expect(chips).toEqual(exerciseNames(db));
    expect(screen.getByRole('tab', { name: /^Overhead Press/ })).toBeSelected();
  });

  it("can't move the first Exercise earlier or the last one later", async () => {
    await pushInProgress();

    await openExerciseMenu('Bench Press (Barbell)');
    expect(screen.getByRole('button', { name: 'Move earlier' })).toBeDisabled();
    await fireEvent.press(screen.getByRole('button', { name: 'Done' }));

    await openExerciseMenu('Triceps Pushdown (Cable)');
    expect(screen.getByRole('button', { name: 'Move later' })).toBeDisabled();
  });
});

describe('Swapping an Exercise', () => {
  async function swapBenchFor(name: string) {
    await openExerciseMenu('Bench Press (Barbell)');
    await fireEvent.press(screen.getByRole('button', { name: 'Swap Exercise' }));
    await fireEvent.changeText(screen.getByLabelText('Search Exercises'), name);
    await fireEvent.press(screen.getByRole('button', { name }));
  }

  it('swaps in an Exercise of the same Kind, keeping its place and logged Sets', async () => {
    const db = await pushInProgress({ benchSetLogged: true });

    await swapBenchFor('Bench Press (Dumbbell)');

    expect(exerciseNames(db)).toEqual(['Bench Press (Dumbbell)', ...PUSH.slice(1)]);
    const sets = getActiveWorkout(db)!.exercises[0].sets;
    expect(sets.map((s) => s.completedAt !== null)).toEqual([true, false, false]);
    expect(screen.queryByLabelText('Search Exercises')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Done' }));
    expect(screen.getByRole('header', { name: 'Bench Press (Dumbbell)' })).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: 'Bench Press (Dumbbell), 1 of 3 Sets done' })).toBeSelected();
  });

  it('asks before swapping in a different Kind, which clears logged Sets', async () => {
    const db = await pushInProgress({ benchSetLogged: true });

    await swapBenchFor('Plank');
    expect(exerciseNames(db)[0]).toBe('Bench Press (Barbell)');
    await pressAlertButton('Swap');

    expect(exerciseNames(db)[0]).toBe('Plank');
    expect(getActiveWorkout(db)!.exercises[0].sets.every((s) => s.completedAt === null)).toBe(true);
  });

  it("doesn't ask when nothing is logged yet", async () => {
    const db = await pushInProgress();

    await swapBenchFor('Plank');

    expect(Alert.alert).not.toHaveBeenCalled();
    expect(exerciseNames(db)[0]).toBe('Plank');
  });
});

describe('Notes and name', () => {
  it('saves notes on an Exercise and shows them under its name', async () => {
    const db = await pushInProgress();

    await openExerciseMenu('Overhead Press (Barbell)');
    await fireEvent.changeText(screen.getByLabelText('Notes for Overhead Press (Barbell)'), 'Seat on 4');
    await fireEvent.press(screen.getByRole('button', { name: 'Done' }));

    expect(getActiveWorkout(db)!.exercises[1].notes).toBe('Seat on 4');
    expect(screen.getByText('Seat on 4')).toBeOnTheScreen();
  });

  it('clears an Exercise note left blank', async () => {
    const db = await pushInProgress();

    await openExerciseMenu('Bench Press (Barbell)');
    await fireEvent.changeText(screen.getByLabelText('Notes for Bench Press (Barbell)'), 'Wide grip');
    await fireEvent.press(screen.getByRole('button', { name: 'Done' }));
    await openExerciseMenu('Bench Press (Barbell)');
    await fireEvent.changeText(screen.getByLabelText('Notes for Bench Press (Barbell)'), '  ');
    await fireEvent.press(screen.getByRole('button', { name: 'Done' }));

    expect(getActiveWorkout(db)!.exercises[0].notes).toBeNull();
  });

  it('renames the Workout and saves its notes', async () => {
    const db = await pushInProgress();

    await fireEvent.press(screen.getByRole('button', { name: 'Rename Push or add notes' }));
    await fireEvent.changeText(screen.getByLabelText('Workout name'), 'Heavy Push');
    await fireEvent.changeText(screen.getByLabelText('Workout notes'), 'Short on time');
    await fireEvent.press(screen.getByRole('button', { name: 'Done' }));

    expect(getActiveWorkout(db)).toMatchObject({ name: 'Heavy Push', notes: 'Short on time' });
    expect(screen.getByRole('button', { name: 'Rename Heavy Push or add notes' })).toBeOnTheScreen();
    expect(screen.queryByLabelText('Workout name')).toBeNull();
  });

  it('refuses an empty Workout name and keeps the form open', async () => {
    const db = await pushInProgress();

    await fireEvent.press(screen.getByRole('button', { name: 'Rename Push or add notes' }));
    await fireEvent.changeText(screen.getByLabelText('Workout name'), ' ');
    await fireEvent.press(screen.getByRole('button', { name: 'Done' }));

    expect(Alert.alert).toHaveBeenCalledWith("Can't do that", 'Give the Workout a name.');
    expect(getActiveWorkout(db)!.name).toBe('Push');
    expect(screen.getByLabelText('Workout name')).toBeOnTheScreen();
  });
});

describe('After an app restart', () => {
  it('keeps every change to the Workout', async () => {
    const db = await pushInProgress();
    await fireEvent.press(screen.getByRole('button', { name: 'Rename Push or add notes' }));
    await fireEvent.changeText(screen.getByLabelText('Workout name'), 'Heavy Push');
    await fireEvent.press(screen.getByRole('button', { name: 'Done' }));
    await openExerciseMenu('Triceps Pushdown (Cable)');
    await fireEvent.press(screen.getByRole('button', { name: 'Move earlier' }));
    await fireEvent.changeText(screen.getByLabelText('Notes for Triceps Pushdown (Cable)'), 'Rope');
    await fireEvent.press(screen.getByRole('button', { name: 'Done' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Add Exercise' }));
    await fireEvent.changeText(screen.getByLabelText('Search Exercises'), 'plank');
    await fireEvent.press(screen.getByRole('button', { name: 'Plank' }));

    await act(async () => screen.unmount());
    await renderApp(db, '/active-workout');

    expect(screen.getByRole('button', { name: 'Rename Heavy Push or add notes' })).toBeOnTheScreen();
    const chips = screen.getAllByRole('tab').map((chip) => chip.props.accessibilityLabel.split(',')[0]);
    expect(chips).toEqual([...PUSH.slice(0, 3), 'Triceps Pushdown (Cable)', 'Lateral Raise (Dumbbell)', 'Plank']);
    await fireEvent.press(screen.getByRole('tab', { name: /^Triceps Pushdown/ }));
    expect(screen.getByText('Rope')).toBeOnTheScreen();
  });
});

describe('Removing what is selected', () => {
  it('shows the next Set to do after the selected Set is removed', async () => {
    const db = await pushInProgress({ benchSetLogged: true });
    await fireEvent.press(screen.getByRole('button', { name: 'Set 3' }));
    expect(screen.getByText('Set 3 of 3')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Remove Set' }));

    expect(getActiveWorkout(db)!.exercises[0].sets).toHaveLength(2);
    expect(screen.getByText('Set 2 of 2')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Set 2' })).toBeSelected();
  });

  it('shows another Exercise after the selected one is removed', async () => {
    await pushInProgress();
    await openExerciseMenu('Lateral Raise (Dumbbell)');
    await fireEvent.press(screen.getByRole('button', { name: 'Remove Exercise' }));
    await pressAlertButton('Remove');

    expect(screen.getByRole('header', { name: 'Triceps Pushdown (Cable)' })).toBeOnTheScreen();
    expect(screen.getByText('Set 1 of 3')).toBeOnTheScreen();
  });
});
