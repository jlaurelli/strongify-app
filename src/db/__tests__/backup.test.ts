/** @jest-environment node */
import { exportBackup } from '../backup';
import { createExercise, removeExercise, updateExercise } from '../exercises';
import { createRoutine, removeRoutine } from '../routines';
import { updateSettings } from '../settings';
import { createSeededTestDatabase } from '../testing/test-database';
import {
  addExerciseToWorkout,
  addSet,
  completeSet,
  getWorkout,
  logPastWorkout,
  setWorkoutExerciseNotes,
  startWorkout,
  updateSet,
  updateWorkout,
} from '../workouts';

const exportedAt = new Date(Date.UTC(2026, 10, 9, 12, 0));
const at = (day: number, hour: number, minute = 0) => new Date(2026, 10, day, hour, minute);

describe('JSON export', () => {
  it('is a versioned Strongify backup with every setting', () => {
    const db = createSeededTestDatabase();
    updateSettings(db, { displayUnit: 'lb', theme: 'light', defaultRestSeconds: 150 });

    const backup = exportBackup(db, exportedAt);

    expect(backup.format).toBe('strongify-backup');
    expect(backup.version).toBe(1);
    expect(backup.exportedAt).toBe('2026-11-09T12:00:00.000Z');
    expect(backup.settings).toEqual({ displayUnit: 'lb', theme: 'light', defaultRestSeconds: 150 });
  });

  it('includes every Exercise, built-in and custom, with its Customised and Archived state', () => {
    const db = createSeededTestDatabase();
    const plankHoldId = createExercise(db, { name: 'Plank Hold', kind: 'duration', restSeconds: 60 });
    updateExercise(db, 'bench-press-barbell', { name: 'Bench' });
    removeExercise(db, 'bench-press-dumbbell');

    const { exercises } = exportBackup(db, exportedAt);

    const byId = new Map(exercises.map((e) => [e.id, e]));
    expect(byId.get(plankHoldId)).toEqual({
      id: plankHoldId,
      name: 'Plank Hold',
      kind: 'duration',
      builtIn: false,
      customised: false,
      archived: false,
      restSeconds: 60,
      createdAt: expect.stringMatching(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/),
    });
    expect(byId.get('bench-press-barbell')).toMatchObject({ name: 'Bench', builtIn: true, customised: true, archived: false });
    expect(byId.get('bench-press-dumbbell')).toMatchObject({ builtIn: true, customised: true, archived: true });
    expect(byId.get('incline-bench-press-barbell')).toMatchObject({ builtIn: true, customised: false, restSeconds: null });
  });

  it('includes every Routine with its Exercises and Target Sets in order, weights as entered', () => {
    const db = createSeededTestDatabase();
    const routineId = createRoutine(db, {
      name: 'Upper',
      exercises: [
        {
          exerciseId: 'bench-press-barbell',
          targetSets: [
            { load: { value: 225, unit: 'lb' }, reps: 5, durationSeconds: null },
            { load: { value: 102.5, unit: 'kg' }, reps: null, durationSeconds: null },
          ],
        },
        { exerciseId: 'plank', targetSets: [{ load: null, reps: null, durationSeconds: 60 }] },
      ],
    });
    removeRoutine(db, 'legs');

    const { routines } = exportBackup(db, exportedAt);

    expect(routines.find((r) => r.id === routineId)).toEqual({
      id: routineId,
      name: 'Upper',
      builtIn: false,
      customised: false,
      archived: false,
      createdAt: expect.any(String),
      exercises: [
        {
          exerciseId: 'bench-press-barbell',
          targetSets: [
            { load: { value: 225, unit: 'lb' }, reps: 5, durationSeconds: null },
            { load: { value: 102.5, unit: 'kg' }, reps: null, durationSeconds: null },
          ],
        },
        { exerciseId: 'plank', targetSets: [{ load: null, reps: null, durationSeconds: 60 }] },
      ],
    });
    expect(routines.find((r) => r.id === 'legs')).toMatchObject({ builtIn: true, customised: true, archived: true });
    expect(routines.find((r) => r.id === 'push')?.exercises).toHaveLength(5);
  });

  it('includes every Workout with its Exercises and Sets, weights as entered', () => {
    const db = createSeededTestDatabase();
    const workoutId = logPastWorkout(db, { name: 'Bench day', startedAt: at(2, 9), finishedAt: at(2, 10) });
    updateWorkout(db, workoutId, { notes: 'Felt strong' });
    const workoutExerciseId = addExerciseToWorkout(db, workoutId, 'bench-press-barbell');
    setWorkoutExerciseNotes(db, workoutExerciseId, 'Seat 4');
    const [firstSetId] = getWorkout(db, workoutId).exercises[0].sets.map((s) => s.id);
    updateSettings(db, { displayUnit: 'lb' });
    updateSet(db, firstSetId, { load: 135, reps: 10, isWarmUp: true });
    completeSet(db, firstSetId, at(2, 9, 5));
    updateSettings(db, { displayUnit: 'kg' });
    const secondSetId = addSet(db, workoutExerciseId);
    updateSet(db, secondSetId, { load: 102.5, reps: 5 });
    completeSet(db, secondSetId, at(2, 9, 10));

    const activeId = startWorkout(db, { routineId: 'push', now: at(3, 18) });
    const activeSetId = getWorkout(db, activeId).exercises[0].sets[0].id;
    completeSet(db, activeSetId, at(3, 18, 5));

    const { workouts } = exportBackup(db, exportedAt);

    expect(workouts.find((w) => w.id === workoutId)).toEqual({
      id: workoutId,
      name: 'Bench day',
      routineId: null,
      startedAt: at(2, 9).toISOString(),
      finishedAt: at(2, 10).toISOString(),
      notes: 'Felt strong',
      restEndsAt: null,
      exercises: [
        {
          exerciseId: 'bench-press-barbell',
          notes: 'Seat 4',
          sets: [
            {
              load: { value: 135, unit: 'lb' },
              reps: 10,
              durationSeconds: null,
              isWarmUp: true,
              completedAt: at(2, 9, 5).toISOString(),
            },
            {
              load: { value: 102.5, unit: 'kg' },
              reps: 5,
              durationSeconds: null,
              isWarmUp: false,
              completedAt: at(2, 9, 10).toISOString(),
            },
          ],
        },
      ],
    });

    const active = workouts.find((w) => w.id === activeId);
    expect(active).toMatchObject({ name: 'Push', routineId: 'push', finishedAt: null, restEndsAt: expect.any(String) });
    expect(active?.exercises).toHaveLength(5);
    expect(active?.exercises[0].sets.map((s) => s.completedAt)).toEqual([at(3, 18, 5).toISOString(), null, null]);
  });

  it('writes a Workout that is Being Edited as it will be saved: only its completed Sets', () => {
    const db = createSeededTestDatabase();
    const workoutId = logPastWorkout(db, { name: 'Bench day', startedAt: at(2, 9), finishedAt: at(2, 10) });
    const benchId = addExerciseToWorkout(db, workoutId, 'bench-press-barbell');
    const [doneId] = getWorkout(db, workoutId).exercises[0].sets.map((s) => s.id);
    updateSet(db, doneId, { load: 100, reps: 5 });
    completeSet(db, doneId, at(2, 9, 5));
    updateSet(db, addSet(db, benchId), { load: 105, reps: 3 });
    addExerciseToWorkout(db, workoutId, 'plank');

    const { workouts } = exportBackup(db, exportedAt);

    expect(workouts).toHaveLength(1);
    expect(workouts[0].exercises).toEqual([
      {
        exerciseId: 'bench-press-barbell',
        notes: null,
        sets: [
          {
            load: { value: 100, unit: 'kg' },
            reps: 5,
            durationSeconds: null,
            isWarmUp: false,
            completedAt: at(2, 9, 5).toISOString(),
          },
        ],
      },
    ]);
  });

  it('leaves out a Workout that is Being Edited with no completed Sets', () => {
    const db = createSeededTestDatabase();
    const workoutId = logPastWorkout(db, { routineId: 'push', startedAt: at(2, 9), finishedAt: at(2, 10) });
    updateSet(db, getWorkout(db, workoutId).exercises[0].sets[0].id, { load: 100, reps: 5 });

    expect(exportBackup(db, exportedAt).workouts).toEqual([]);
  });

  it('is plain JSON that survives being written to a file and read back', () => {
    const db = createSeededTestDatabase();
    const workoutId = startWorkout(db, { routineId: 'push', now: at(4, 7) });
    const setId = getWorkout(db, workoutId).exercises[0].sets[0].id;
    updateSet(db, setId, { load: 60 });
    completeSet(db, setId, at(4, 7, 3));

    const backup = exportBackup(db, exportedAt);

    expect(JSON.parse(JSON.stringify(backup))).toStrictEqual(backup);
  });
});
