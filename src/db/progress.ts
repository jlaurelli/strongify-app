import type { LoggedSet } from '@/domain/exercise';
import { bestEstimated1RMKg, bestPerformance } from '@/domain/progress';

import type { Database } from './database';
import { getExercise } from './exercises';
import { exerciseHistory } from './workouts';

export type ProgressPoint = { date: Date; value: number };

export type ProgressSeries = {
  estimated1RM: ProgressPoint[] | null;
  best: ProgressPoint[];
};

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
