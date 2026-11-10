import { act, fireEvent, screen, within } from 'expo-router/testing-library';
import { Alert } from 'react-native';

import { createRoutine, findRoutine, getRoutine, listRoutines } from '@/db/routines';
import { EMPTY_SET_VALUES } from '@/db/set-values';
import { createSeededTestDatabase } from '@/db/testing/test-database';
import { getWorkout, logPastWorkout, startWorkout } from '@/db/workouts';
import { renderApp } from '@/testing/render-app';

const kg = (value: number) => ({ value, unit: 'kg' as const });

/** The Routine editor on screen; every tab stays mounted, so queries look only inside it. */
const editor = () => within(screen.getByTestId('routine-editor-screen'));

/** Taps the button labelled `label` in the confirmation the app last showed. */
async function confirm(alert: jest.SpyInstance<void, Parameters<typeof Alert.alert>>, label: string) {
  const buttons = alert.mock.lastCall?.[2] ?? [];
  const button = buttons.find((b) => b.text === label);
  if (!button?.onPress) throw new Error(`No "${label}" button in the confirmation`);
  await act(async () => button.onPress?.());
}

/** Picks an Exercise in the editor's Exercise picker. */
async function addExercise(search: string, name: string) {
  await fireEvent.press(editor().getByRole('button', { name: 'Add Exercise' }));
  const picker = within(screen.getByTestId('routine-exercise-picker'));
  await fireEvent.changeText(picker.getByLabelText('Search Exercises'), search);
  await fireEvent.press(picker.getByRole('button', { name }));
}

describe('Routines', () => {
  afterEach(() => jest.restoreAllMocks());

  it('creates a Routine from the Workout tab with Exercises and Target Sets whose values are optional', async () => {
    const db = createSeededTestDatabase();
    await renderApp(db, '/workout');

    await fireEvent.press(screen.getByRole('button', { name: 'Manage Routines' }));
    await fireEvent.press(screen.getByRole('button', { name: 'New Routine' }));
    await fireEvent.changeText(editor().getByLabelText('Routine name'), 'Arms');

    await addExercise('bench', 'Bench Press (Barbell)');
    await fireEvent.changeText(editor().getByLabelText('Weight, Set 1 of Bench Press (Barbell)'), '60');
    await fireEvent.changeText(editor().getByLabelText('Reps, Set 1 of Bench Press (Barbell)'), '8');
    await fireEvent.press(editor().getByRole('button', { name: 'Add Set to Bench Press (Barbell)' }));
    // The new Target Set repeats the last one; its weight can be left out.
    expect(editor().getByLabelText('Reps, Set 2 of Bench Press (Barbell)')).toHaveDisplayValue('8');
    await fireEvent.changeText(editor().getByLabelText('Weight, Set 2 of Bench Press (Barbell)'), '');

    await addExercise('plank', 'Plank');
    await fireEvent.changeText(editor().getByLabelText('Duration, Set 1 of Plank'), '45');

    await fireEvent.press(editor().getByRole('button', { name: 'Save Routine' }));

    const created = listRoutines(db).find((r) => r.name === 'Arms');
    expect(created).toBeDefined();
    const routine = getRoutine(db, created!.id);
    expect(routine.exercises.map((e) => [e.exercise.id, e.targetSets])).toEqual([
      ['bench-press-barbell', [{ ...EMPTY_SET_VALUES, load: kg(60), reps: 8 }, { ...EMPTY_SET_VALUES, reps: 8 }]],
      ['plank', [{ ...EMPTY_SET_VALUES, durationSeconds: 45 }]],
    ]);
    expect(screen).toHavePathname('/workout/routines');
    expect(screen.getByRole('button', { name: 'Edit Arms' })).toBeOnTheScreen();
  });

  it('renames a built-in Routine and reorders and edits its Exercises and Target Sets, leaving past Workouts unchanged', async () => {
    const db = createSeededTestDatabase();
    const pastWorkoutId = startWorkout(db, { routineId: 'push', now: new Date('2026-11-01T09:00:00Z') });
    const pastWorkout = getWorkout(db, pastWorkoutId);
    await renderApp(db, '/workout/routines');

    await fireEvent.press(screen.getByRole('button', { name: 'Edit Push' }));
    expect(editor().getByLabelText('Routine name')).toHaveDisplayValue('Push');
    await fireEvent.changeText(editor().getByLabelText('Routine name'), 'Push Day');
    await fireEvent.press(editor().getByRole('button', { name: 'Move Overhead Press (Barbell) up' }));
    await fireEvent.press(editor().getByRole('button', { name: 'Remove Triceps Pushdown (Cable)' }));
    await fireEvent.press(editor().getByRole('button', { name: 'Remove Set 3 of Bench Press (Barbell)' }));
    await fireEvent.changeText(editor().getByLabelText('Reps, Set 1 of Bench Press (Barbell)'), '3');
    await fireEvent.changeText(editor().getByLabelText('Weight, Set 1 of Bench Press (Barbell)'), '102.5');
    await fireEvent.press(editor().getByRole('button', { name: 'Save Routine' }));

    const push = getRoutine(db, 'push');
    expect(push).toMatchObject({ name: 'Push Day', customised: true });
    expect(push.exercises.map((e) => e.exercise.name)).toEqual([
      'Overhead Press (Barbell)',
      'Bench Press (Barbell)',
      'Incline Bench Press (Dumbbell)',
      'Lateral Raise (Dumbbell)',
    ]);
    expect(push.exercises[1].targetSets).toEqual([
      { ...EMPTY_SET_VALUES, load: kg(102.5), reps: 3 },
      { ...EMPTY_SET_VALUES, reps: 5 },
    ]);
    expect(getWorkout(db, pastWorkoutId)).toEqual(pastWorkout);
    expect(screen.getByRole('button', { name: 'Edit Push Day' })).toBeOnTheScreen();
  });

  it('asks before removing, then Archives a Routine a Workout came from and keeps that Workout', async () => {
    const alert = jest.spyOn(Alert, 'alert');
    const db = createSeededTestDatabase();
    const routineId = createRoutine(db, { name: 'Arms', exercises: [{ exerciseId: 'dip', targetSets: [EMPTY_SET_VALUES] }] });
    const workoutId = logPastWorkout(db, {
      routineId,
      startedAt: new Date('2026-11-01T09:00:00Z'),
      finishedAt: new Date('2026-11-01T10:00:00Z'),
    });
    await renderApp(db, '/workout/routines');

    await fireEvent.press(screen.getByRole('button', { name: 'Edit Arms' }));
    await fireEvent.press(editor().getByRole('button', { name: 'Remove Routine' }));
    expect(alert).toHaveBeenLastCalledWith('Remove Arms?', expect.any(String), expect.any(Array));
    // Nothing changes until the lifter confirms.
    expect(listRoutines(db).map((r) => r.name)).toContain('Arms');

    await confirm(alert, 'Remove');

    expect(listRoutines(db).map((r) => r.name)).not.toContain('Arms');
    expect(getRoutine(db, routineId).archived).toBe(true);
    expect(getWorkout(db, workoutId).routineId).toBe(routineId);
    expect(screen).toHavePathname('/workout/routines');
    expect(screen.queryByRole('button', { name: 'Edit Arms' })).not.toBeOnTheScreen();
  });

  it('deletes a Routine no Workout came from', async () => {
    const alert = jest.spyOn(Alert, 'alert');
    const db = createSeededTestDatabase();
    const routineId = createRoutine(db, { name: 'Arms', exercises: [] });
    await renderApp(db, `/workout/routines/${routineId}`);

    await fireEvent.press(editor().getByRole('button', { name: 'Remove Routine' }));
    await confirm(alert, 'Remove');

    expect(findRoutine(db, routineId)).toBeNull();
  });

  it('shows a plain message instead of saving a Routine without a name', async () => {
    const alert = jest.spyOn(Alert, 'alert');
    const db = createSeededTestDatabase();
    const before = listRoutines(db);
    await renderApp(db, '/workout/routines/new');

    await fireEvent.changeText(editor().getByLabelText('Routine name'), '  ');
    await fireEvent.press(editor().getByRole('button', { name: 'Save Routine' }));

    expect(alert).toHaveBeenCalledWith("Can't do that", 'Give the Routine a name.');
    expect(listRoutines(db)).toEqual(before);
    expect(screen).toHavePathname('/workout/routines/new');
  });
});
