import { estimated1RMKg } from './estimated-1rm';
import type { ExerciseKind, LoggedSet, PerformanceByKind } from './exercise';
import { toKg } from './weight';

export function bestEstimated1RMKg(sets: readonly LoggedSet<'weightReps'>[]): number | null {
  return best(sets, (set) => estimated1RMKg(set.weight, set.reps));
}

export function bestPerformance<K extends ExerciseKind>(kind: K, sets: readonly LoggedSet<K>[]): number | null {
  return best(sets, (set) => measure(kind, set));
}

export type ChartRange = '3m' | '1y' | 'all';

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
