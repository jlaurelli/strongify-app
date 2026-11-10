/** @jest-environment node */
import type { Database } from '../database';
import { createExercise } from '../exercises';
import { progressSeries } from '../progress';
import { updateSettings } from '../settings';
import { createSeededTestDatabase } from '../testing/test-database';
import { addExerciseToWorkout, addSet, completeSet, getWorkout, logPastWorkout, saveWorkoutEdits, updateSet } from '../workouts';
import type { WeightUnit } from '@/domain/weight';

type SetInput = { load?: number; unit?: WeightUnit; reps?: number; durationSeconds?: number; isWarmUp?: boolean };

const day = (d: number) => new Date(2026, 0, d, 18);

/** Logs a finished past Workout of one Exercise; a load is typed in `unit` (kg by default). */
function logWorkout(db: Database, exerciseId: string, startedAt: Date, sets: SetInput[]) {
  const workoutId = logPastWorkout(db, { startedAt, finishedAt: new Date(startedAt.getTime() + 3600_000) });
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
}

describe('progress series', () => {
  it('has one Estimated 1RM point per Workout, oldest first, from its best Set', () => {
    const db = createSeededTestDatabase();
    const id = createExercise(db, { name: 'Floor Press', kind: 'weightReps' });
    logWorkout(db, id, day(9), [{ load: 90, reps: 3 }, { load: 100, reps: 1 }]);
    logWorkout(db, id, day(2), [{ load: 60, reps: 10 }, { load: 70, reps: 1 }]);

    expect(progressSeries(db, id, { from: null }).estimated1RM).toEqual([
      { date: day(2), value: 80 },
      { date: day(9), value: 100 },
    ]);
  });

  it('leaves Warm-up Sets and Sets above 12 reps out of the Estimated 1RM', () => {
    const db = createSeededTestDatabase();
    const id = createExercise(db, { name: 'Floor Press', kind: 'weightReps' });
    logWorkout(db, id, day(2), [{ load: 120, reps: 1, isWarmUp: true }, { load: 60, reps: 13 }, { load: 30, reps: 12 }]);
    logWorkout(db, id, day(9), [{ load: 50, reps: 20 }]);

    expect(progressSeries(db, id, { from: null }).estimated1RM).toEqual([{ date: day(2), value: 42 }]);
  });

  it('picks the heaviest weight by exact mass when kg and lb are mixed', () => {
    const db = createSeededTestDatabase();
    const id = createExercise(db, { name: 'Floor Press', kind: 'weightReps' });
    // 225 lb is 102.06 kg, heavier than 102 kg, though both display as 102 kg.
    logWorkout(db, id, day(2), [{ load: 102, reps: 1 }, { load: 225, unit: 'lb', reps: 1 }, { load: 20, unit: 'kg', reps: 1, isWarmUp: true }]);
    logWorkout(db, id, day(9), [{ load: 100, reps: 5 }, { load: 220, unit: 'lb', reps: 1 }]);

    const series = progressSeries(db, id, { from: null });
    expect(series.best).toEqual([
      { date: day(2), value: 102.05828325 },
      { date: day(9), value: 100 },
    ]);
    expect(series.estimated1RM?.[0].value).toBeCloseTo(102.05828325);
    expect(series.estimated1RM?.[1].value).toBeCloseTo(116.667, 3);
  });

  it('charts each Kind by its best-performance measure, with no Estimated 1RM', () => {
    const db = createSeededTestDatabase();
    const dips = createExercise(db, { name: 'Weighted Dip', kind: 'weightedBodyweight' });
    const pullUps = createExercise(db, { name: 'Strict Pull-up', kind: 'bodyweightReps' });
    const plank = createExercise(db, { name: 'Long Plank', kind: 'duration' });
    logWorkout(db, dips, day(2), [{ load: 10, reps: 8 }, { load: 45, unit: 'lb', reps: 3 }]);
    logWorkout(db, pullUps, day(2), [{ reps: 12 }, { reps: 30, isWarmUp: true }, { reps: 9 }]);
    logWorkout(db, plank, day(2), [{ durationSeconds: 60 }, { durationSeconds: 95 }]);

    expect(progressSeries(db, dips, { from: null })).toEqual({
      estimated1RM: null,
      best: [{ date: day(2), value: 20.41165665 }],
    });
    expect(progressSeries(db, pullUps, { from: null })).toEqual({ estimated1RM: null, best: [{ date: day(2), value: 12 }] });
    expect(progressSeries(db, plank, { from: null })).toEqual({ estimated1RM: null, best: [{ date: day(2), value: 95 }] });
  });

  it('only includes Workouts started on or after the range start', () => {
    const db = createSeededTestDatabase();
    const id = createExercise(db, { name: 'Floor Press', kind: 'weightReps' });
    logWorkout(db, id, day(2), [{ load: 80, reps: 1 }]);
    logWorkout(db, id, day(9), [{ load: 90, reps: 1 }]);
    logWorkout(db, id, day(16), [{ load: 100, reps: 1 }]);

    const series = progressSeries(db, id, { from: day(9) });
    expect(series.best.map((p) => p.value)).toEqual([90, 100]);
    expect(series.estimated1RM?.map((p) => p.value)).toEqual([90, 100]);
  });
});
