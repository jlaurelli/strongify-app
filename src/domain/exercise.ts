import type { Weight } from './weight';

export type ExerciseKind = 'weightReps' | 'bodyweightReps' | 'weightedBodyweight' | 'duration';

/** What one Set records, per Exercise Kind. */
export type PerformanceByKind = {
  weightReps: { weight: Weight; reps: number };
  bodyweightReps: { reps: number };
  weightedBodyweight: { addedLoad: Weight; reps: number };
  duration: { durationSeconds: number };
};

export type Performance<K extends ExerciseKind> = PerformanceByKind[K];

export type LoggedSet<K extends ExerciseKind> = Performance<K> & { isWarmUp: boolean };

export type Exercise = {
  id: string;
  name: string;
  kind: ExerciseKind;
  builtIn: boolean;
  archived: boolean;
};

/** Active Exercise names are unique, ignoring case; Archived ones don't count. */
export function isExerciseNameAvailable(
  name: string,
  exercises: readonly Exercise[],
  exceptId?: string,
): boolean {
  const wanted = name.trim().toLocaleLowerCase();
  if (wanted === '') return false;
  return !exercises.some(
    (e) => !e.archived && e.id !== exceptId && e.name.trim().toLocaleLowerCase() === wanted,
  );
}
