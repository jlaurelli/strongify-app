import { estimated1RMKg } from './estimated-1rm';
import type { ExerciseKind, LoggedSet, PerformanceByKind } from './exercise';
import { toKg } from './weight';

/** A Workout's best Estimated 1RM in kg, from its non-warm-up Sets of 1–12 reps; null if none qualify. */
export function bestEstimated1RMKg(sets: readonly LoggedSet<'weightReps'>[]): number | null {
  return best(sets, (set) => estimated1RMKg(set.weight, set.reps));
}

/**
 * A Workout's best performance by the Exercise Kind's measure, from its non-warm-up Sets:
 * heaviest weight or Added Load (kg, by exact mass), most reps, or longest hold (seconds).
 * Null if every Set was a Warm-up Set.
 */
export function bestPerformance<K extends ExerciseKind>(kind: K, sets: readonly LoggedSet<K>[]): number | null {
  return best(sets, (set) => measure(kind, set));
}

/** The time range a progress chart shows: 3 months, 1 year or all time. */
export type ChartRange = '3m' | '1y' | 'all';

/** When a chart range starts, counting back calendar months from `now`; null for all time. */
export function chartRangeStart(range: ChartRange, now: Date): Date | null {
  if (range === 'all') return null;
  const months = range === '3m' ? 3 : 12;
  const start = new Date(now);
  start.setDate(1);
  start.setMonth(start.getMonth() - months);
  const lastDay = new Date(start.getFullYear(), start.getMonth() + 1, 0).getDate();
  start.setDate(Math.min(now.getDate(), lastDay));
  return start;
}

function measure(kind: ExerciseKind, set: LoggedSet<ExerciseKind>): number {
  switch (kind) {
    case 'weightReps':
      return toKg((set as PerformanceByKind['weightReps']).weight);
    case 'weightedBodyweight':
      return toKg((set as PerformanceByKind['weightedBodyweight']).addedLoad);
    case 'bodyweightReps':
      return (set as PerformanceByKind['bodyweightReps']).reps;
    case 'duration':
      return (set as PerformanceByKind['duration']).durationSeconds;
    default:
      throw new Error(`Unknown exercise kind: ${kind satisfies never}`);
  }
}

function best<S extends { isWarmUp: boolean }>(sets: readonly S[], score: (set: S) => number | null): number | null {
  let result: number | null = null;
  for (const set of sets) {
    if (set.isWarmUp) continue;
    const value = score(set);
    if (value !== null && (result === null || value > result)) result = value;
  }
  return result;
}
