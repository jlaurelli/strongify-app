/** @jest-environment node */
import { eq } from 'drizzle-orm';

import {
  createRoutine,
  createRoutineFromWorkout,
  findRoutine,
  getRoutine,
  listRoutines,
  removeRoutine,
  saveRoutine,
  updateRoutineFromWorkout,
} from '../routines';
import * as schema from '../schema';
import { syncBuiltIns } from '../seed';
import { EMPTY_SET_VALUES } from '../set-values';
import { createSeededTestDatabase } from '../testing/test-database';
import { addExerciseToWorkout, addSet, completeSet, finishWorkout, getWorkout, startWorkout, updateSet } from '../workouts';

const kg = (value: number) => ({ value, unit: 'kg' as const });
const target = (load: number | null, reps: number | null) => ({ ...EMPTY_SET_VALUES, load: load === null ? null : kg(load), reps });

describe('routines', () => {
  it('stores Target Sets exactly, with optional fields', () => {
    const db = createSeededTestDatabase();
    const id = createRoutine(db, {
      name: 'Arms',
      exercises: [{ exerciseId: 'curl-barbell', targetSets: [target(40, 10), target(null, 12)] }],
    });
    expect(getRoutine(db, id).exercises[0].targetSets).toEqual([target(40, 10), target(null, 12)]);
  });

  it('refuses an empty name when creating or saving a Routine', () => {
    const db = createSeededTestDatabase();
    const before = listRoutines(db);
    expect(() => createRoutine(db, { name: '  ', exercises: [] })).toThrow(
      expect.objectContaining({ code: 'routineNameEmpty' }),
    );
    expect(() => saveRoutine(db, 'push', { name: '', exercises: [] })).toThrow(
      expect.objectContaining({ code: 'routineNameEmpty' }),
    );
    expect(listRoutines(db)).toEqual(before);
    expect(getRoutine(db, 'push').exercises).toHaveLength(5);
  });

  it('finds a Routine by id, or null when there is none', () => {
    const db = createSeededTestDatabase();
    expect(findRoutine(db, 'push')).toEqual(getRoutine(db, 'push'));
    expect(findRoutine(db, 'nope')).toBeNull();
  });

  it('marks a saved built-in as Customised, so the catalog sync leaves it alone', () => {
    const db = createSeededTestDatabase();
    saveRoutine(db, 'push', { name: 'My Push', exercises: [{ exerciseId: 'dip', targetSets: [target(null, 10)] }] });
    syncBuiltIns(db);
    const push = getRoutine(db, 'push');
    expect(push).toMatchObject({ name: 'My Push', customised: true });
    expect(push.exercises.map((e) => e.exercise.id)).toEqual(['dip']);
  });

  it('Archives built-ins, so the catalog sync never brings them back', () => {
    const db = createSeededTestDatabase();
    expect(removeRoutine(db, 'legs')).toBe('archived');
    expect(listRoutines(db).map((r) => r.id)).not.toContain('legs');
    syncBuiltIns(db);
    expect(listRoutines(db).map((r) => r.id)).not.toContain('legs');
  });

  it('deletes a custom Routine no Workout came from', () => {
    const db = createSeededTestDatabase();
    const id = createRoutine(db, { name: 'Temp', exercises: [{ exerciseId: 'dip', targetSets: [target(null, 10)] }] });
    expect(removeRoutine(db, id)).toBe('deleted');
    expect(() => getRoutine(db, id)).toThrow(expect.objectContaining({ code: 'notFound' }));
  });

  it('Archives a custom Routine a Workout came from, keeping the Workout linked to it', () => {
    const db = createSeededTestDatabase();
    const id = createRoutine(db, { name: 'Temp', exercises: [] });
    const workoutId = startWorkout(db, { routineId: id, now: new Date() });
    expect(removeRoutine(db, id)).toBe('archived');
    expect(listRoutines(db).map((r) => r.id)).not.toContain(id);
    expect(getRoutine(db, id).archived).toBe(true);
    expect(getWorkout(db, workoutId).routineId).toBe(id);
  });

  it('leaves an Archived custom Routine not Customised, like an Archived custom Exercise', () => {
    const db = createSeededTestDatabase();
    const id = createRoutine(db, { name: 'Temp', exercises: [] });
    startWorkout(db, { routineId: id, now: new Date() });
    removeRoutine(db, id);
    expect(getRoutine(db, id)).toMatchObject({ builtIn: false, archived: true, customised: false });
  });

  it('marks an Archived built-in as Customised, so an app update never changes it', () => {
    const db = createSeededTestDatabase();
    removeRoutine(db, 'legs');
    expect(getRoutine(db, 'legs')).toMatchObject({ builtIn: true, archived: true, customised: true });
  });

  it('leaves a saved custom Routine not Customised, even one stored as Customised by an older version', () => {
    const db = createSeededTestDatabase();
    db.insert(schema.routines).values({ id: 'old-arms', name: 'Arms', customised: true }).run();
    saveRoutine(db, 'old-arms', { name: 'Arms', exercises: [] });
    expect(getRoutine(db, 'old-arms')).toMatchObject({ builtIn: false, customised: false });
  });

  it('never changes a Workout when its Routine is edited', () => {
    const db = createSeededTestDatabase();
    const workoutId = startWorkout(db, { routineId: 'push', now: new Date() });
    saveRoutine(db, 'push', { name: 'Push', exercises: [] });
    expect(getWorkout(db, workoutId).exercises).toHaveLength(5);
  });

  describe('from a Workout', () => {
    function loggedWorkout(db: ReturnType<typeof createSeededTestDatabase>) {
      const now = new Date(2026, 10, 1, 9);
      const workoutId = startWorkout(db, { routineId: 'push', now });
      const workout = getWorkout(db, workoutId);
      // Keep only bench (3 sets + 1 extra) and add dips.
      for (const workoutExercise of workout.exercises.slice(1)) {
        db.delete(schema.workoutExercises).where(eq(schema.workoutExercises.id, workoutExercise.id)).run();
      }
      const bench = workout.exercises[0];
      addSet(db, bench.id);
      const dips = addExerciseToWorkout(db, workoutId, 'dip');
      for (const set of getWorkout(db, workoutId).exercises.flatMap((e) => e.sets)) {
        updateSet(db, set.id, { load: 100, reps: 5 });
        completeSet(db, set.id, now);
      }
      finishWorkout(db, workoutId, now);
      return { workoutId, dips };
    }

    it('creates a new Routine targeting what was logged', () => {
      const db = createSeededTestDatabase();
      const { workoutId } = loggedWorkout(db);
      const routine = getRoutine(db, createRoutineFromWorkout(db, workoutId, 'Bench & Dips'));
      expect(routine.exercises.map((e) => [e.exercise.id, e.targetSets.length])).toEqual([
        ['bench-press-barbell', 4],
        ['dip', 1],
      ]);
      expect(routine.exercises[0].targetSets[0]).toEqual(target(100, 5));
      expect(routine.exercises[1].targetSets[0]).toEqual({ ...EMPTY_SET_VALUES, reps: 5 });
    });

    it('updates a Routine, keeping existing Target Sets and extending with the last one', () => {
      const db = createSeededTestDatabase();
      const { workoutId } = loggedWorkout(db);
      updateRoutineFromWorkout(db, 'push', workoutId);
      const push = getRoutine(db, 'push');
      expect(push.customised).toBe(true);
      expect(push.exercises.map((e) => e.exercise.id)).toEqual(['bench-press-barbell', 'dip']);
      expect(push.exercises[0].targetSets).toEqual([target(null, 5), target(null, 5), target(null, 5), target(null, 5)]);
      expect(push.exercises[1].targetSets).toEqual([{ ...EMPTY_SET_VALUES, reps: 5 }]);
    });
  });
});
