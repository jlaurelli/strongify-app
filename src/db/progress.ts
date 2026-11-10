import type { LoggedSet } from '@/domain/exercise';
import { bestEstimated1RMKg, bestPerformance } from '@/domain/progress';

import type { Database } from './database';
import { getExercise } from './exercises';
import { exerciseHistory } from './workouts';

/** A chart point: a value in kg for masses, reps, or seconds for a hold. */
export type ProgressPoint = { date: Date; value: number };

export type ProgressSeries = {
  /** Estimated 1RM in kg; null for Exercises that aren't weight × reps. */
  estimated1RM: ProgressPoint[] | null;
  /** The Exercise Kind's best-performance measure. */
  best: ProgressPoint[];
};

/**
 * Progress chart points for an Exercise, one per finished Workout from its best
 * non-warm-up Set, since `from` (all time when null), oldest first.
 */
export function progressSeries(db: Database, exerciseId: string, { from }: { from: Date | null }): ProgressSeries {
  const exercise = getExercise(db, exerciseId);
  const workouts = exerciseHistory(db, exerciseId)
    .filter((w) => from === null || w.startedAt >= from)
    .reverse();
  const estimated1RM: ProgressPoint[] = [];
  const best: ProgressPoint[] = [];
  for (const workout of workouts) {
    const date = workout.startedAt;
    const performance = bestPerformance(exercise.kind, workout.sets);
    if (performance !== null) best.push({ date, value: performance });
    if (exercise.kind === 'weightReps') {
      const estimate = bestEstimated1RMKg(workout.sets as LoggedSet<'weightReps'>[]);
      if (estimate !== null) estimated1RM.push({ date, value: estimate });
    }
  }
  return { estimated1RM: exercise.kind === 'weightReps' ? estimated1RM : null, best };
}
