/** @jest-environment node */
import { getExercise, listExercises } from '../exercises';
import { getRoutine, listRoutines } from '../routines';
import { syncBuiltIns } from '../seed';
import { getSettings } from '../settings';
import { fixtureTags, migrationTags, openFixture, upgradeToLatest, type FixtureDatabase } from '../testing/upgrade-database';
import { exerciseHistory, getActiveWorkout, getWorkout, listWorkouts, previousSets, workoutRecords } from '../workouts';

/**
 * Every fixture holds the same lifter's data, stored as the app stored it at
 * that migration. After upgrading to the latest migration and the launch-time
 * catalog sync, all of it must still read back as the lifter entered it.
 */
function upgraded(tag: string) {
  const db = openFixture(tag);
  upgradeToLatest(db);
  syncBuiltIns(db);
  return db;
}

const at = (day: number, hour: number, minute = 0, second = 0) => new Date(Date.UTC(2026, 10, day, hour, minute, second));
const kg = (value: number) => ({ value, unit: 'kg' });
const lb = (value: number) => ({ value, unit: 'lb' });

describe('upgrading an existing database', () => {
  it('has a fixture for every migration but the newest', () => {
    expect(fixtureTags()).toEqual(expect.arrayContaining(migrationTags().slice(0, -1)));
  });

  describe.each(fixtureTags())('from %s', (tag) => {
    let db: FixtureDatabase;
    beforeAll(() => {
      db = upgraded(tag);
    });

    const exerciseNamed = (name: string) => {
      const exercise = listExercises(db, { includeArchived: true }).find((e) => e.name === name);
      if (!exercise) throw new Error(`No Exercise called ${name}`);
      return exercise;
    };

    const workoutNamed = (name: string) => {
      const workout = listWorkouts(db).find((w) => w.name === name);
      if (!workout) throw new Error(`No Workout called ${name}`);
      return workout;
    };

    it('keeps Settings', () => {
      expect(getSettings(db)).toMatchObject({ displayUnit: 'lb', theme: 'light', defaultRestSeconds: 150 });
    });

    it('keeps custom Exercises of every Exercise Kind', () => {
      expect(exerciseNamed('Landmine Press')).toMatchObject({ kind: 'weightReps', builtIn: false, archived: false, restSeconds: 90 });
      expect(exerciseNamed('Nordic Curl')).toMatchObject({ kind: 'bodyweightReps', builtIn: false, restSeconds: null });
      expect(exerciseNamed('Ring Dip (Weighted)')).toMatchObject({ kind: 'weightedBodyweight', builtIn: false });
      expect(exerciseNamed('Wall Sit')).toMatchObject({ kind: 'duration', builtIn: false });
      expect(exerciseNamed('Old Machine Row')).toMatchObject({ kind: 'weightReps', archived: true });
    });

    it('keeps Customised built-in Exercises as the lifter left them', () => {
      expect(getExercise(db, 'dip')).toMatchObject({ name: 'Parallel Bar Dip', builtIn: true, customised: true, archived: false });
      expect(getExercise(db, 'pec-deck')).toMatchObject({ builtIn: true, customised: true, archived: true });
      expect(getExercise(db, 'bench-press-barbell')).toMatchObject({ name: 'Bench Press (Barbell)', builtIn: true });
    });

    it('keeps a custom Routine with its Target Sets', () => {
      const routine = listRoutines(db).find((r) => r.name === 'Upper A');
      expect(routine).toMatchObject({ builtIn: false, archived: false });
      expect(
        getRoutine(db, routine!.id).exercises.map((e) => ({ exercise: e.exercise.name, targetSets: e.targetSets })),
      ).toEqual([
        {
          exercise: 'Bench Press (Barbell)',
          targetSets: [
            { load: kg(60), reps: 5, durationSeconds: null },
            { load: kg(60), reps: 5, durationSeconds: null },
          ],
        },
        { exercise: 'Landmine Press', targetSets: [{ load: null, reps: 10, durationSeconds: null }] },
        { exercise: 'Wall Sit', targetSets: [{ load: null, reps: null, durationSeconds: 30 }] },
      ]);
    });

    it('keeps finished Workouts in history', () => {
      expect(
        listWorkouts(db).map((w) => ({ name: w.name, startedAt: w.startedAt, finishedAt: w.finishedAt, notes: w.notes, setCount: w.setCount })),
      ).toEqual([
        { name: 'Bench and Dips', startedAt: at(5, 18), finishedAt: at(5, 19), notes: null, setCount: 5 },
        { name: 'Upper A', startedAt: at(2, 9), finishedAt: at(2, 10), notes: 'Felt strong', setCount: 7 },
      ]);
      const upperA = workoutNamed('Upper A');
      expect(upperA.routineId).toBe(listRoutines(db).find((r) => r.name === 'Upper A')!.id);
    });

    it('keeps every Set exactly as entered, in kg and lb', () => {
      expect(exerciseHistory(db, 'bench-press-barbell')).toEqual([
        {
          workoutId: expect.any(String),
          name: 'Bench and Dips',
          startedAt: at(5, 18),
          sets: [
            { weight: lb(135), reps: 5, isWarmUp: false },
            { weight: kg(62.5), reps: 3, isWarmUp: false },
          ],
        },
        {
          workoutId: expect.any(String),
          name: 'Upper A',
          startedAt: at(2, 9),
          sets: [
            { weight: kg(40), reps: 8, isWarmUp: true },
            { weight: kg(60), reps: 5, isWarmUp: false },
            { weight: kg(60), reps: 5, isWarmUp: false },
          ],
        },
      ]);
      expect(exerciseHistory(db, exerciseNamed('Landmine Press').id)[0].sets).toEqual([{ weight: lb(45), reps: 10, isWarmUp: false }]);
      expect(exerciseHistory(db, exerciseNamed('Ring Dip (Weighted)').id)[0].sets).toEqual([{ addedLoad: kg(10), reps: 8, isWarmUp: false }]);
      expect(exerciseHistory(db, exerciseNamed('Nordic Curl').id)[0].sets).toEqual([{ reps: 6, isWarmUp: false }]);
      expect(exerciseHistory(db, exerciseNamed('Wall Sit').id).map((w) => w.sets)).toEqual([
        [{ durationSeconds: 45, isWarmUp: false }],
        [{ durationSeconds: 30, isWarmUp: false }],
      ]);
      expect(exerciseHistory(db, exerciseNamed('Old Machine Row').id)[0].sets).toEqual([{ weight: lb(100), reps: 10, isWarmUp: false }]);
    });

    it('keeps Workout Exercise notes', () => {
      const benchAndDips = workoutNamed('Bench and Dips');
      expect(getWorkout(db, benchAndDips.id).exercises.map((e) => [e.exercise.name, e.notes])).toEqual([
        ['Bench Press (Barbell)', null],
        ['Parallel Bar Dip', null],
        ['Old Machine Row', 'Seat on 4'],
        ['Wall Sit', null],
      ]);
    });

    it('keeps the Personal Records a Workout set', () => {
      const benchAndDips = workoutNamed('Bench and Dips');
      const records = Object.fromEntries(workoutRecords(db, benchAndDips.id).map((r) => [r.exercise.name, r.records]));
      expect(records['Bench Press (Barbell)']).toEqual([
        { type: 'heaviestWeight', weight: kg(62.5), reps: 3 },
        expect.objectContaining({ type: 'bestEstimated1RM', weight: lb(135), reps: 5 }),
      ]);
      expect(records['Parallel Bar Dip']).toEqual([{ type: 'mostReps', reps: 12 }]);
      expect(records['Wall Sit']).toEqual([{ type: 'longestHold', durationSeconds: 45 }]);
    });

    it('keeps the Active Workout with its Rest Timer and uncompleted Set', () => {
      const active = getActiveWorkout(db);
      expect(active).toMatchObject({ name: 'Morning Bench', startedAt: at(8, 7), finishedAt: null, restEndsAt: at(8, 7, 7, 30) });
      const [bench] = active!.exercises;
      expect(bench.exercise.id).toBe('bench-press-barbell');
      expect(bench.sets).toMatchObject([
        { loadValue: 140, loadUnit: 'lb', reps: 3, completedAt: at(8, 7, 5) },
        { loadValue: null, loadUnit: null, reps: null, completedAt: null },
      ]);
      expect(previousSets(db, bench.id)).toEqual([
        { weight: lb(135), reps: 5, isWarmUp: false },
        { weight: kg(62.5), reps: 3, isWarmUp: false },
      ]);
    });
  });
});
