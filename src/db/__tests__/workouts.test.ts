/** @jest-environment node */
import { RuleViolation } from '../errors';
import { progressSeries } from '../progress';
import { createExercise, updateExercise } from '../exercises';
import { updateSettings } from '../settings';
import { createSeededTestDatabase } from '../testing/test-database';
import {
  addExerciseToWorkout,
  addSet,
  adjustRestTimer,
  completeSet,
  deleteWorkout,
  discardAndStartWorkout,
  discardWorkout,
  exerciseHistory,
  findWorkout,
  finishWorkout,
  getActiveWorkout,
  getWorkout,
  listWorkouts,
  logPastWorkout,
  moveWorkoutExercise,
  previousSets,
  removeSet,
  saveWorkoutEdits,
  startWorkout,
  swapWorkoutExercise,
  tidyAbandonedEdits,
  updateSet,
  updateWorkout,
  workoutRecords,
} from '../workouts';

type Db = ReturnType<typeof createSeededTestDatabase>;

const at = (day: number, hour: number, minute = 0) => new Date(2026, 10, day, hour, minute);
const seconds = (date: Date, s: number) => new Date(date.getTime() + s * 1000);
const violation = (code: string) => expect.objectContaining({ name: 'RuleViolation', code });

/** Logs and finishes a one-Exercise Workout with the given sets of [load, reps]. */
function logBench(db: Db, day: number, sets: [number, number][]) {
  const now = at(day, 9);
  const workoutId = startWorkout(db, { now });
  const workoutExerciseId = addExerciseToWorkout(db, workoutId, 'bench-press-barbell');
  const first = getWorkout(db, workoutId).exercises[0].sets[0].id;
  sets.forEach(([load, reps], i) => {
    const setId = i === 0 ? first : addSet(db, workoutExerciseId);
    updateSet(db, setId, { load, reps });
    completeSet(db, setId, now);
  });
  return { workoutId, workoutExerciseId, result: finishWorkout(db, workoutId, seconds(now, 3600)) };
}

describe('starting a Workout', () => {
  it('copies a Routine, named after it, with Target Sets as Set values', () => {
    const db = createSeededTestDatabase();
    const workout = getWorkout(db, startWorkout(db, { routineId: 'push', now: at(1, 9) }));
    expect(workout.name).toBe('Push');
    expect(workout.routineId).toBe('push');
    expect(workout.exercises).toHaveLength(5);
    expect(workout.exercises[0].sets.map((s) => [s.loadValue, s.reps, s.completedAt])).toEqual([
      [null, 5, null],
      [null, 5, null],
      [null, 5, null],
    ]);
  });

  it('names an empty Workout after the time of day', () => {
    const db = createSeededTestDatabase();
    expect(getWorkout(db, startWorkout(db, { now: at(1, 18) })).name).toBe('Evening Workout');
  });

  it('allows only one Active Workout', () => {
    const db = createSeededTestDatabase();
    startWorkout(db, { now: at(1, 9) });
    expect(() => startWorkout(db, { now: at(1, 10) })).toThrow(violation('activeWorkoutExists'));
  });

  it('discards the Active Workout and starts a new one in one step', () => {
    const db = createSeededTestDatabase();
    const old = startWorkout(db, { routineId: 'legs', now: at(1, 9) });

    const id = discardAndStartWorkout(db, old, { routineId: 'push', now: at(1, 10) });

    expect(findWorkout(db, old)).toBeNull();
    expect(getActiveWorkout(db)).toMatchObject({ id, name: 'Push', startedAt: at(1, 10) });
  });

  it('keeps the Active Workout when the new one cannot start', () => {
    const db = createSeededTestDatabase();
    const old = startWorkout(db, { routineId: 'legs', now: at(1, 9) });

    expect(() => discardAndStartWorkout(db, old, { routineId: 'no-such-routine', now: at(1, 10) })).toThrow(
      violation('notFound'),
    );
    expect(getActiveWorkout(db)?.id).toBe(old);
  });
});

describe('Sets', () => {
  it('stores a typed load in the Display Unit', () => {
    const db = createSeededTestDatabase();
    updateSettings(db, { displayUnit: 'lb' });
    const workoutId = startWorkout(db, { now: at(1, 9) });
    addExerciseToWorkout(db, workoutId, 'bench-press-barbell');
    const set = getWorkout(db, workoutId).exercises[0].sets[0];
    updateSet(db, set.id, { load: 225, reps: 5 });
    expect(getWorkout(db, workoutId).exercises[0].sets[0]).toMatchObject({ loadValue: 225, loadUnit: 'lb' });
  });

  it('fills untouched fields from Previous, keeping its original unit', () => {
    const db = createSeededTestDatabase();
    logBench(db, 1, [[100, 5], [100, 5]]);
    updateSettings(db, { displayUnit: 'lb' });

    const workoutId = startWorkout(db, { now: at(3, 9) });
    const workoutExerciseId = addExerciseToWorkout(db, workoutId, 'bench-press-barbell');
    const [first] = getWorkout(db, workoutId).exercises[0].sets;
    const second = addSet(db, workoutExerciseId);
    expect(previousSets(db, workoutExerciseId)).toEqual([
      { weight: { value: 100, unit: 'kg' }, reps: 5, isWarmUp: false },
      { weight: { value: 100, unit: 'kg' }, reps: 5, isWarmUp: false },
    ]);

    completeSet(db, first.id, at(3, 9));
    updateSet(db, second, { reps: 6 });
    completeSet(db, second, at(3, 9));

    const sets = getWorkout(db, workoutId).exercises[0].sets;
    expect(sets.map((s) => [s.loadValue, s.loadUnit, s.reps])).toEqual([
      [100, 'kg', 5],
      [100, 'kg', 6],
    ]);
  });

  it('refuses to complete a Set with a missing value and no Previous', () => {
    const db = createSeededTestDatabase();
    const workoutId = startWorkout(db, { routineId: 'push', now: at(1, 9) });
    const set = getWorkout(db, workoutId).exercises[0].sets[0];
    expect(() => completeSet(db, set.id, at(1, 9))).toThrow(violation('setIncomplete'));
  });

  it('renumbers Sets when one is removed', () => {
    const db = createSeededTestDatabase();
    const workoutId = startWorkout(db, { routineId: 'push', now: at(1, 9) });
    const [first] = getWorkout(db, workoutId).exercises[0].sets;
    removeSet(db, first.id);
    expect(getWorkout(db, workoutId).exercises[0].sets.map((s) => s.position)).toEqual([0, 1]);
  });
});

describe('Rest Timer', () => {
  it('starts on completing a Set, using the default or the Exercise override', () => {
    const db = createSeededTestDatabase();
    const workoutId = startWorkout(db, { now: at(1, 9) });
    addExerciseToWorkout(db, workoutId, 'push-up');
    const set = getWorkout(db, workoutId).exercises[0].sets[0];
    updateSet(db, set.id, { reps: 20, isWarmUp: true });
    completeSet(db, set.id, at(1, 9));
    expect(getWorkout(db, workoutId).restEndsAt).toEqual(seconds(at(1, 9), 180));

    updateExercise(db, 'push-up', { restSeconds: 60 });
    completeSet(db, set.id, at(1, 10));
    expect(getWorkout(db, workoutId).restEndsAt).toEqual(seconds(at(1, 10), 60));
  });

  it('adjusts by ±15 s and stops once moved into the past', () => {
    const db = createSeededTestDatabase();
    const workoutId = startWorkout(db, { now: at(1, 9) });
    addExerciseToWorkout(db, workoutId, 'push-up');
    const set = getWorkout(db, workoutId).exercises[0].sets[0];
    updateSet(db, set.id, { reps: 20 });
    completeSet(db, set.id, at(1, 9));

    adjustRestTimer(db, workoutId, 15, at(1, 9));
    expect(getWorkout(db, workoutId).restEndsAt).toEqual(seconds(at(1, 9), 195));
    adjustRestTimer(db, workoutId, -15, seconds(at(1, 9), 190));
    expect(getWorkout(db, workoutId).restEndsAt).toBeNull();
  });

  it('stays off when an elapsed Rest Timer is adjusted', () => {
    const db = createSeededTestDatabase();
    const workoutId = startWorkout(db, { now: at(1, 9) });
    addExerciseToWorkout(db, workoutId, 'push-up');
    const set = getWorkout(db, workoutId).exercises[0].sets[0];
    updateSet(db, set.id, { reps: 20 });
    completeSet(db, set.id, at(1, 9));

    // Rest (3:00) ended 5 s ago; +15 s must not bring it back with 10 s left.
    adjustRestTimer(db, workoutId, 15, seconds(at(1, 9), 185));
    expect(getWorkout(db, workoutId).restEndsAt).toBeNull();
  });

  it('does not run when completing Sets in a finished Workout', () => {
    const db = createSeededTestDatabase();
    const { workoutId, workoutExerciseId } = logBench(db, 1, [[100, 5]]);
    const extra = addSet(db, workoutExerciseId);
    updateSet(db, extra, { load: 100, reps: 5 });
    completeSet(db, extra, at(2, 9));
    expect(getWorkout(db, workoutId).restEndsAt).toBeNull();
  });
});

describe('finishing a Workout', () => {
  it('drops uncompleted Sets and empty Exercises', () => {
    const db = createSeededTestDatabase();
    const workoutId = startWorkout(db, { routineId: 'push', now: at(1, 9) });
    const [bench] = getWorkout(db, workoutId).exercises;
    updateSet(db, bench.sets[1].id, { load: 100 });
    completeSet(db, bench.sets[1].id, at(1, 9));
    finishWorkout(db, workoutId, at(1, 10));

    const workout = getWorkout(db, workoutId);
    expect(workout.finishedAt).toEqual(at(1, 10));
    expect(workout.exercises).toHaveLength(1);
    expect(workout.exercises[0].sets.map((s) => s.position)).toEqual([0]);
    expect(getActiveWorkout(db)).toBeNull();
  });

  it('refuses to finish with nothing completed, leaving the Workout active', () => {
    const db = createSeededTestDatabase();
    const workoutId = startWorkout(db, { routineId: 'push', now: at(1, 9) });
    expect(() => finishWorkout(db, workoutId, at(1, 10))).toThrow(violation('nothingLogged'));
    expect(getActiveWorkout(db)?.exercises).toHaveLength(5);
  });

  it('reports new Personal Records, including overall records the first time', () => {
    const db = createSeededTestDatabase();
    const first = logBench(db, 1, [[100, 5]]);
    expect(first.result.records[0].records.map((r) => r.type).sort()).toEqual(['bestEstimated1RM', 'heaviestWeight']);

    const second = logBench(db, 2, [[105, 5]]);
    expect(second.result.records[0].exercise.id).toBe('bench-press-barbell');
    expect(second.result.records[0].records.map((r) => r.type).sort()).toEqual(['bestEstimated1RM', 'heaviestWeight']);

    expect(logBench(db, 3, [[90, 5]]).result.records).toEqual([]);
  });

  it('reports whether the structure differs from the Routine', () => {
    const db = createSeededTestDatabase();
    const complete = (workoutId: string) => {
      for (const workoutExercise of getWorkout(db, workoutId).exercises) {
        for (const set of workoutExercise.sets) {
          updateSet(db, set.id, { load: 50, reps: 5, durationSeconds: 45 });
          completeSet(db, set.id, at(1, 9));
        }
      }
    };

    const same = startWorkout(db, { routineId: 'full-body', now: at(1, 9) });
    complete(same);
    expect(finishWorkout(db, same, at(1, 10)).routineChanged).toBe(false);

    const changed = startWorkout(db, { routineId: 'full-body', now: at(2, 9) });
    addSet(db, getWorkout(db, changed).exercises[0].id);
    complete(changed);
    expect(finishWorkout(db, changed, at(2, 10)).routineChanged).toBe(true);
  });

  it('can discard only the Active Workout', () => {
    const db = createSeededTestDatabase();
    const { workoutId } = logBench(db, 1, [[100, 5]]);
    expect(() => discardWorkout(db, workoutId)).toThrow(RuleViolation);
    const active = startWorkout(db, { now: at(2, 9) });
    discardWorkout(db, active);
    expect(getActiveWorkout(db)).toBeNull();
  });
});

describe('editing Workouts', () => {
  it('reorders Exercises', () => {
    const db = createSeededTestDatabase();
    const workoutId = startWorkout(db, { routineId: 'push', now: at(1, 9) });
    const ids = getWorkout(db, workoutId).exercises.map((e) => e.id);
    moveWorkoutExercise(db, ids[4], 0);
    expect(getWorkout(db, workoutId).exercises.map((e) => e.id)).toEqual([ids[4], ids[0], ids[1], ids[2], ids[3]]);
  });

  it('keeps Set values when swapping to an Exercise of the same kind, and clears them otherwise', () => {
    const db = createSeededTestDatabase();
    const workoutId = startWorkout(db, { routineId: 'push', now: at(1, 9) });
    const [bench] = getWorkout(db, workoutId).exercises;

    swapWorkoutExercise(db, bench.id, 'bench-press-dumbbell');
    expect(getWorkout(db, workoutId).exercises[0].sets[0].reps).toBe(5);

    swapWorkoutExercise(db, bench.id, 'plank');
    expect(getWorkout(db, workoutId).exercises[0].sets[0].reps).toBeNull();
  });

  it('renames a Workout, trimming the name, and rejects an empty name', () => {
    const db = createSeededTestDatabase();
    const workoutId = startWorkout(db, { routineId: 'push', now: at(1, 9) });

    updateWorkout(db, workoutId, { name: '  Heavy Push ', notes: 'Gym was busy' });
    expect(getWorkout(db, workoutId)).toMatchObject({ name: 'Heavy Push', notes: 'Gym was busy' });

    expect(() => updateWorkout(db, workoutId, { name: '  ' })).toThrow(violation('workoutNameEmpty'));
    expect(getWorkout(db, workoutId).name).toBe('Heavy Push');
  });

  it('rejects a finish time before the start', () => {
    const db = createSeededTestDatabase();
    const { workoutId } = logBench(db, 1, [[100, 5]]);
    expect(() => updateWorkout(db, workoutId, { finishedAt: at(1, 8) })).toThrow(violation('invalidWorkoutTimes'));
  });

  it('backfills a past Workout that slots into history by its date', () => {
    const db = createSeededTestDatabase();
    logBench(db, 5, [[100, 5]]);

    const pastId = logPastWorkout(db, { routineId: 'push', startedAt: at(2, 9), finishedAt: at(2, 10) });
    const [bench] = getWorkout(db, pastId).exercises;
    updateSet(db, bench.sets[0].id, { load: 110 });
    completeSet(db, bench.sets[0].id, at(8, 12));
    saveWorkoutEdits(db, pastId);

    expect(listWorkouts(db).map((w) => w.startedAt)).toEqual([at(5, 9), at(2, 9)]);
    // The backfilled 110 kg came first, so it was a first-time record and day 5 broke nothing.
    expect(workoutRecords(db, pastId)[0].records.map((r) => r.type).sort()).toEqual(['bestEstimated1RM', 'heaviestWeight']);
    expect(exerciseHistory(db, 'bench-press-barbell').map((h) => h.startedAt)).toEqual([at(5, 9), at(2, 9)]);
  });

  it('rejects a past Workout that finishes before it starts', () => {
    const db = createSeededTestDatabase();
    expect(() => logPastWorkout(db, { startedAt: at(2, 10), finishedAt: at(2, 9) })).toThrow(
      violation('invalidWorkoutTimes'),
    );
  });
});

describe('deleting and tidying Workouts', () => {
  it('refuses to delete the Active Workout, which is discarded instead', () => {
    const db = createSeededTestDatabase();
    const workoutId = startWorkout(db, { now: at(1, 9) });
    expect(() => deleteWorkout(db, workoutId)).toThrow(violation('workoutNotActive'));
    expect(getActiveWorkout(db)?.id).toBe(workoutId);
  });

  it('tidies finished Workouts left mid-edit, and leaves the Active Workout alone', () => {
    const db = createSeededTestDatabase();
    // A finished Workout whose edit was abandoned with an extra, incomplete Set.
    const { workoutId: edited, workoutExerciseId } = logBench(db, 1, [[100, 5]]);
    addSet(db, workoutExerciseId);
    // A past Workout logged, then abandoned before any Set was completed.
    const emptyPast = logPastWorkout(db, { startedAt: at(2, 9), finishedAt: at(2, 10) });
    addExerciseToWorkout(db, emptyPast, 'push-up');
    // The Active Workout keeps its incomplete Set.
    const active = startWorkout(db, { now: at(3, 9) });
    addExerciseToWorkout(db, active, 'push-up');

    tidyAbandonedEdits(db);

    expect(getWorkout(db, edited).exercises[0].sets).toHaveLength(1);
    expect(findWorkout(db, emptyPast)).toBeNull();
    expect(getWorkout(db, active).exercises[0].sets).toHaveLength(1);
  });
});

describe('history', () => {
  it('finds a Workout by id, or null when there is none', () => {
    const db = createSeededTestDatabase();
    const { workoutId } = logBench(db, 1, [[100, 5]]);
    expect(findWorkout(db, workoutId)).toEqual(getWorkout(db, workoutId));
    expect(findWorkout(db, 'missing')).toBeNull();
  });

  it('lists finished Workouts newest first, not the Active one', () => {
    const db = createSeededTestDatabase();
    logBench(db, 1, [[100, 5]]);
    logBench(db, 2, [[100, 5], [100, 5]]);
    startWorkout(db, { now: at(3, 9) });
    expect(listWorkouts(db).map((w) => [w.startedAt, w.exerciseNames, w.setCount])).toEqual([
      [at(2, 9), ['Bench Press (Barbell)'], 2],
      [at(1, 9), ['Bench Press (Barbell)'], 1],
    ]);
  });

  it('leaves a Workout out of the list until one of its Sets is completed', () => {
    const db = createSeededTestDatabase();
    logBench(db, 1, [[100, 5]]);
    const pastId = logPastWorkout(db, { name: 'Leg day', routineId: 'legs', startedAt: at(2, 9), finishedAt: at(2, 10) });
    const [firstSetId] = getWorkout(db, pastId).exercises[0].sets.map((s) => s.id);
    updateSet(db, firstSetId, { load: 100, reps: 5 });
    expect(listWorkouts(db).map((w) => w.startedAt)).toEqual([at(1, 9)]);

    completeSet(db, firstSetId, at(2, 9, 5));

    expect(listWorkouts(db).map((w) => [w.name, w.setCount])).toEqual([
      ['Leg day', 1],
      ['Morning Workout', 1],
    ]);
  });

  it('ignores the incomplete Sets of a Workout that is Being Edited', () => {
    const db = createSeededTestDatabase();
    logBench(db, 1, [[100, 5]]);
    const { workoutId, workoutExerciseId } = logBench(db, 2, [[100, 5]]);
    updateSet(db, addSet(db, workoutExerciseId), { load: 200, reps: 5 });
    addExerciseToWorkout(db, workoutId, 'back-squat');
    updateSet(db, getWorkout(db, workoutId).exercises[1].sets[0].id, { load: 300, reps: 5 });
    const activeId = startWorkout(db, { now: at(3, 9) });
    const activeBenchId = addExerciseToWorkout(db, activeId, 'bench-press-barbell');

    expect(listWorkouts(db).map((w) => [w.startedAt, w.exerciseNames, w.setCount])).toEqual([
      [at(2, 9), ['Bench Press (Barbell)'], 1],
      [at(1, 9), ['Bench Press (Barbell)'], 1],
    ]);
    expect(exerciseHistory(db, 'bench-press-barbell').map((w) => w.sets)).toEqual([
      [{ weight: { value: 100, unit: 'kg' }, reps: 5, isWarmUp: false }],
      [{ weight: { value: 100, unit: 'kg' }, reps: 5, isWarmUp: false }],
    ]);
    expect(exerciseHistory(db, 'back-squat')).toEqual([]);
    expect(previousSets(db, activeBenchId)).toEqual([{ weight: { value: 100, unit: 'kg' }, reps: 5, isWarmUp: false }]);
    expect(workoutRecords(db, workoutId)).toEqual([]);
    expect(progressSeries(db, 'bench-press-barbell', { from: null }).best.map((p) => p.value)).toEqual([100, 100]);
  });

  it('works for custom Exercises too', () => {
    const db = createSeededTestDatabase();
    const id = createExercise(db, { name: 'Farmer Hold', kind: 'duration' });
    const workoutId = startWorkout(db, { now: at(1, 9) });
    addExerciseToWorkout(db, workoutId, id);
    const set = getWorkout(db, workoutId).exercises[0].sets[0];
    updateSet(db, set.id, { durationSeconds: 60 });
    completeSet(db, set.id, at(1, 9));
    finishWorkout(db, workoutId, at(1, 10));
    expect(exerciseHistory(db, id)).toEqual([
      { workoutId, name: 'Morning Workout', startedAt: at(1, 9), sets: [{ durationSeconds: 60, isWarmUp: false }] },
    ]);
  });
});
