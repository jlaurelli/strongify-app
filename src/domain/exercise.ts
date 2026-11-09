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

/** The Exercises whose name contains every word of the search, ignoring case and word order. */
export function searchExercises<E extends { name: string }>(exercises: readonly E[], search: string): E[] {
  const words = search.toLocaleLowerCase().split(/\s+/).filter(Boolean);
  return exercises.filter((e) => {
    const name = e.name.toLocaleLowerCase();
    return words.every((word) => name.includes(word));
  });
}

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
