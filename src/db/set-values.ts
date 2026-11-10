import type { ExerciseKind, LoggedSet, Performance } from '@/domain/exercise';
import type { Weight, WeightUnit } from '@/domain/weight';

/**
 * The stored fields of a Target Set or Set, independent of Exercise Kind.
 * `load` is the weight, or the Added Load for weighted bodyweight Exercises.
 */
export type SetValues = { load: Weight | null; reps: number | null; durationSeconds: number | null };

export const EMPTY_SET_VALUES: SetValues = { load: null, reps: null, durationSeconds: null };

type SetColumns = {
  loadValue: number | null;
  loadUnit: WeightUnit | null;
  reps: number | null;
  durationSeconds: number | null;
};

export function valuesOf(row: SetColumns): SetValues {
  return {
    load: row.loadValue !== null && row.loadUnit !== null ? { value: row.loadValue, unit: row.loadUnit } : null,
    reps: row.reps,
    durationSeconds: row.durationSeconds,
  };
}

export function columnsOf(values: SetValues): SetColumns {
  return {
    loadValue: values.load?.value ?? null,
    loadUnit: values.load?.unit ?? null,
    reps: values.reps,
    durationSeconds: values.durationSeconds,
  };
}

/** The fields of `values` that the Exercise Kind records, as a partial Performance. */
export function partialPerformance<K extends ExerciseKind>(kind: K, values: SetValues): Partial<Performance<K>> {
  const result: Record<string, unknown> = {};
  if (kind === 'weightReps' && values.load) result.weight = values.load;
  if (kind === 'weightedBodyweight' && values.load) result.addedLoad = values.load;
  if (kind !== 'duration' && values.reps !== null) result.reps = values.reps;
  if (kind === 'duration' && values.durationSeconds !== null) result.durationSeconds = values.durationSeconds;
  return result as Partial<Performance<K>>;
}

const REQUIRED_FIELDS: Record<ExerciseKind, readonly string[]> = {
  weightReps: ['weight', 'reps'],
  weightedBodyweight: ['addedLoad', 'reps'],
  bodyweightReps: ['reps'],
  duration: ['durationSeconds'],
};

export function isComplete<K extends ExerciseKind>(kind: K, partial: Partial<Performance<K>>): partial is Performance<K> {
  return REQUIRED_FIELDS[kind].every((field) => (partial as Record<string, unknown>)[field] !== undefined);
}

export function valuesFromPerformance<K extends ExerciseKind>(kind: K, performance: Partial<Performance<K>>): SetValues {
  const p = performance as Partial<Record<'weight' | 'addedLoad', Weight> & Record<'reps' | 'durationSeconds', number>>;
  return {
    load: (kind === 'weightedBodyweight' ? p.addedLoad : p.weight) ?? null,
    reps: p.reps ?? null,
    durationSeconds: p.durationSeconds ?? null,
  };
}

/**
 * Whether a completed Set's values are exactly what its Exercise Kind records: every field the
 * Kind needs, and none it doesn't (no load on a duration Set, for example).
 */
export function fitsKind(kind: ExerciseKind, values: SetValues): boolean {
  const performance = partialPerformance(kind, values);
  if (!isComplete(kind, performance)) return false;
  const recorded = valuesFromPerformance(kind, performance);
  return (
    recorded.reps === values.reps &&
    recorded.durationSeconds === values.durationSeconds &&
    recorded.load?.value === values.load?.value &&
    recorded.load?.unit === values.load?.unit
  );
}

/** The Set as logged, or null if it isn't completed or is missing a field its Exercise Kind needs. */
export function loggedSetOf<K extends ExerciseKind>(
  kind: K,
  row: SetColumns & { isWarmUp: boolean; completedAt: Date | null },
): LoggedSet<K> | null {
  if (row.completedAt === null) return null;
  const performance = partialPerformance(kind, valuesOf(row));
  return isComplete(kind, performance) ? { ...performance, isWarmUp: row.isWarmUp } : null;
}
