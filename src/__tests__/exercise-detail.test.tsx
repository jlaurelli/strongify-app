import { fireEvent, screen, within } from 'expo-router/testing-library';

import type { Database } from '@/db/database';
import { createExercise } from '@/db/exercises';
import { updateSettings } from '@/db/settings';
import { createSeededTestDatabase } from '@/db/testing/test-database';
import { addExerciseToWorkout, addSet, completeSet, getWorkout, logPastWorkout, saveWorkoutEdits, updateSet } from '@/db/workouts';
import type { WeightUnit } from '@/domain/weight';
import { renderApp } from '@/testing/render-app';

type LoggedSetInput = {
  load?: number;
  unit?: WeightUnit;
  reps?: number;
  durationSeconds?: number;
  isWarmUp?: boolean;
};

/**
 * Logs a finished past Workout with the given Sets of one Exercise, typed the way the lifter
 * would: a load is stored in the Display Unit at the time, so `unit` switches it first.
 */
function logWorkout(db: Database, exerciseId: string, name: string, day: string, sets: LoggedSetInput[]): string {
  const startedAt = new Date(`${day}T18:00:00Z`);
  const workoutId = logPastWorkout(db, { name, startedAt, finishedAt: new Date(`${day}T19:00:00Z`) });
  const workoutExerciseId = addExerciseToWorkout(db, workoutId, exerciseId);
  for (let i = 1; i < sets.length; i++) addSet(db, workoutExerciseId);
  const setIds = getWorkout(db, workoutId).exercises[0].sets.map((s) => s.id);
  sets.forEach(({ load, unit = 'kg', reps, durationSeconds, isWarmUp }, i) => {
    updateSettings(db, { displayUnit: unit });
    updateSet(db, setIds[i], { load, reps, durationSeconds, isWarmUp });
    completeSet(db, setIds[i], startedAt);
  });
  updateSettings(db, { displayUnit: 'kg' });
  saveWorkoutEdits(db, workoutId);
  return workoutId;
}

/** A weight × reps Exercise logged in kg one week and in lb the next, with a Warm-up Set. */
function seedMixedUnitBench(db: Database) {
  const id = createExercise(db, { name: 'Floor Press', kind: 'weightReps' });
  const older = logWorkout(db, id, 'Push A', '2026-03-02', [
    { load: 100, reps: 5 },
    { load: 100, reps: 4 },
  ]);
  const newer = logWorkout(db, id, 'Push B', '2026-03-09', [
    { load: 20, reps: 15, isWarmUp: true },
    { load: 225, unit: 'lb', reps: 3 },
  ]);
  return { id, older, newer };
}

describe('Exercise detail', () => {
  it('opens from the Exercises tab and lists Sets grouped by Workout, newest first', async () => {
    const db = createSeededTestDatabase();
    const { older, newer } = seedMixedUnitBench(db);
    await renderApp(db, '/exercises');

    await fireEvent.changeText(screen.getByLabelText('Search Exercises'), 'floor');
    await fireEvent.press(screen.getByRole('button', { name: 'Floor Press' }));

    const page = within(screen.getByTestId('exercise-detail-screen'));
    expect(page.getAllByRole('header').map((h) => h.props.children)).toEqual(
      expect.arrayContaining(['Push B', 'Push A']),
    );
    const workoutNames = page.getAllByRole('header').map((h) => h.props.children);
    expect(workoutNames.indexOf('Push B')).toBeLessThan(workoutNames.indexOf('Push A'));

    const newest = within(page.getByTestId(`exercise-history-${newer}`));
    expect(newest.getByText('20 kg × 15')).toBeOnTheScreen();
    expect(newest.getByText('W')).toBeOnTheScreen();
    expect(newest.getByText('102 kg × 3')).toBeOnTheScreen();
    const oldest = within(page.getByTestId(`exercise-history-${older}`));
    expect(oldest.getByText('100 kg × 5')).toBeOnTheScreen();
    expect(oldest.getByText('100 kg × 4')).toBeOnTheScreen();
  });

  it('shows the Personal Records of a weight × reps Exercise logged in mixed units, leaving out Warm-up Sets', async () => {
    const db = createSeededTestDatabase();
    const { id } = seedMixedUnitBench(db);
    await renderApp(db, `/exercises/${id}`);

    const records = within(screen.getByTestId('personal-records'));
    // 225 lb is 102.06 kg: heavier than 100 kg, shown rounded in kg.
    expect(records.getByLabelText('Heaviest weight: 102 kg × 3')).toBeOnTheScreen();
    // 100 kg × 5 estimates 116.67 kg; 225 lb × 3 only 112.27 kg.
    expect(records.getByLabelText('Best Estimated 1RM: 116.5 kg, from 100 kg × 5')).toBeOnTheScreen();
    expect(records.getByLabelText('Most reps at 102 kg: 3 reps')).toBeOnTheScreen();
    expect(records.getByLabelText('Most reps at 100 kg: 5 reps')).toBeOnTheScreen();
    // The Warm-up Set of 20 kg × 15 sets no record.
    expect(records.queryByLabelText(/\b20 kg/)).not.toBeOnTheScreen();
  });

  it('shows history and Personal Records in the Display Unit without changing what was logged', async () => {
    const db = createSeededTestDatabase();
    const { id, older, newer } = seedMixedUnitBench(db);
    updateSettings(db, { displayUnit: 'lb' });
    await renderApp(db, `/exercises/${id}`);

    expect(within(screen.getByTestId(`exercise-history-${older}`)).getByText('220 lb × 5')).toBeOnTheScreen();
    expect(within(screen.getByTestId(`exercise-history-${newer}`)).getByText('225 lb × 3')).toBeOnTheScreen();
    const records = within(screen.getByTestId('personal-records'));
    expect(records.getByLabelText('Heaviest weight: 225 lb × 3')).toBeOnTheScreen();
    expect(records.getByLabelText('Best Estimated 1RM: 257 lb, from 220 lb × 5')).toBeOnTheScreen();

    const loads = getWorkout(db, older).exercises[0].sets.map((s) => [s.loadValue, s.loadUnit]);
    expect(loads).toEqual([
      [100, 'kg'],
      [100, 'kg'],
    ]);
  });

  it.each([
    [
      'weighted bodyweight',
      'weightedBodyweight',
      [{ load: 20, reps: 5 }, { load: 10, reps: 8 }, { load: 30, reps: 2, isWarmUp: true }],
      ['Heaviest Added Load: +20 kg × 5', 'Most reps at +20 kg: 5 reps', 'Most reps at +10 kg: 8 reps'],
    ],
    ['bodyweight', 'bodyweightReps', [{ reps: 12 }, { reps: 15 }], ['Most reps: 15 reps']],
    ['duration', 'duration', [{ durationSeconds: 75 }, { durationSeconds: 90 }], ['Longest hold: 1:30']],
  ] as const)('shows the Personal Records of a %s Exercise', async (_, kind, sets, expected) => {
    const db = createSeededTestDatabase();
    const id = createExercise(db, { name: 'Test Exercise', kind });
    logWorkout(db, id, 'Accessories', '2026-03-02', [...sets]);
    await renderApp(db, `/exercises/${id}`);

    const records = within(screen.getByTestId('personal-records'));
    for (const label of expected) expect(records.getByLabelText(label)).toBeOnTheScreen();
    expect(records.getAllByLabelText(/: /)).toHaveLength(expected.length);
  });

  it('keeps the Exercise editor one tap away', async () => {
    const db = createSeededTestDatabase();
    await renderApp(db, '/exercises/pull-up');

    expect(screen.getByText('No Sets logged yet. Finished Workouts will appear here.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Edit Exercise' }));

    expect(screen).toHavePathname('/exercises/pull-up/edit');
    expect(within(screen.getByTestId('edit-exercise-screen')).getByLabelText('Name')).toHaveDisplayValue('Pull-up');
  });
});
